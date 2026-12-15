import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BadgePercent,
  Check,
  Factory,
  History,
  NotebookPen,
  Package,
  PackagePlus,
  Pencil,
  Receipt,
  RotateCcw,
  Tag,
  Trash2,
  Wheat,
  X,
} from "lucide-react";
import {
  Campo,
  Carregando,
  Indicador,
  Mensagem,
  NumeroInput,
  Secao,
  Selo,
  Titulo,
  classeBotao,
  classeCampo,
  classeEntrada,
  classeTextoLongo,
  corTom,
  tabela,
  tomVariacao,
} from "@/components/base";
import { BotaoImprimir } from "@/components/relatorios/BotaoImprimir";
import { ProdutoBusca } from "@/components/ProdutoBusca";
import { useConfirmacao } from "@/components/comum/Confirmacao";
import { LoadingButton } from "@/components/comum/LoadingButton";
import { notify } from "@/components/comum/notify";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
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
  chaveAdicional,
  type ChavePct,
  type Percentuais,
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
import {
  CASAS_QUANTIDADE,
  data as fmtData,
  moeda,
  moedaUnitaria,
  numero,
  pct,
} from "@/lib/formato";
import { useImpressao } from "@/lib/relatorios";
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

const pctsVazios: PercentuaisFicha = {
  ...(Object.fromEntries(CHAVES_PCT.map((k) => [k, null])) as Record<ChavePct, null>),
  pctsAdicionais: {},
};
/**
 * Chave de cada linha do editor. Aleatória de propósito: um contador no módulo volta a zero
 * quando o Vite recarrega o arquivo (HMR) e repetia chaves de linhas já na tela, fazendo uma
 * edição de custo valer para vários insumos. randomUUID só existe em https/localhost.
 */
const novaChave = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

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
    pcts: {
      ...(Object.fromEntries(CHAVES_PCT.map((k) => [k, f[k]])) as Record<ChavePct, number | null>),
      pctsAdicionais: { ...(f.pctsAdicionais ?? {}) },
    },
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
    // Em ordem fixa: tirar e repor um valor próprio não conta como alteração.
    pctsAdicionais: Object.fromEntries(
      Object.entries(e.pcts.pctsAdicionais).sort(([x], [y]) => x.localeCompare(y)),
    ),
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
  const { imprimirFicha, imprimindo } = useImpressao();
  // O que está gravado (para saber se há alteração não salva).
  const [inicial, setInicial] = useState(() => estadoInicial(ficha));
  const [e, setE] = useState<Estado>(inicial);
  const [erros, setErros] = useState<string[]>([]);
  const { confirmar, dialogo } = useConfirmacao();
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
    const p = problemas(e);
    setErros(p);
    const dados = paraEnvio(e);
    if (p.length || !dados) return;
    try {
      const salva = await salvar.mutateAsync({ id, dados });
      if (!id) {
        notify.success("Ficha criada", e.produto?.descricao);
        await navigate({ to: "/fichas/$id", params: { id: salva.id }, replace: true });
        return;
      }
      setInicial(e);
      notify.success("Ficha salva", e.produto?.descricao);
    } catch (err) {
      setErros([mensagemDeErro(err)]);
    }
  };

  // Ctrl+S (Cmd+S no Mac) salva a ficha em vez de abrir o "Salvar página" do navegador.
  const botaoSalvar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const atalho = (ev: KeyboardEvent) => {
      if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== "s") return;
      ev.preventDefault();
      if (ev.repeat || !alterado) return;
      // Tira o foco do campo antes: o campo numérico só arredonda o valor ao perder o foco.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      // No ciclo seguinte o botão já enxerga o valor arredondado; desabilitado (salvando), não faz nada.
      setTimeout(() => botaoSalvar.current?.click());
    };
    window.addEventListener("keydown", atalho);
    return () => window.removeEventListener("keydown", atalho);
  }, [alterado]);

  // Erro ao salvar pela barra do rodapé: a mensagem fica no topo, então leva a pessoa até ela.
  const caixaErros = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (erros.length) caixaErros.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [erros]);

  const apagar = async () => {
    if (!id) return;
    const ok = await confirmar({
      titulo: "Excluir esta ficha?",
      descricao: `A ficha de "${e.produto?.descricao ?? ""}" e a composição dela serão apagadas. Isso não pode ser desfeito.`,
    });
    if (!ok) return;
    try {
      await excluir.mutateAsync(id);
      notify.success("Ficha excluída", e.produto?.descricao);
      await navigate({ to: "/" });
    } catch (err) {
      setErros([mensagemDeErro(err)]);
    }
  };

  const unidadeFinal = normalizarUnidade(e.unidadeRendimento) || "UN";

  return (
    <div className="space-y-5">
      <Titulo
        antes={
          <Link
            to="/"
            className="focus-ring mb-1 inline-flex items-center gap-1.5 rounded-sm text-meta font-medium text-brand-muted transition-colors hover:text-brand-blue"
          >
            <ArrowLeft className="size-3.5" /> Fichas técnicas
          </Link>
        }
        titulo={id ? (e.produto?.descricao ?? "Ficha técnica") : "Nova ficha técnica"}
        descricao={
          id
            ? "Composição, custo por unidade, preço sugerido e produções registradas."
            : "Escolha o produto final, monte a composição e veja o preço sugerido."
        }
        acoes={
          <>
            {alterado && (
              <Selo tom="aviso" className="h-6 px-2.5 text-meta">
                <span className="size-1.5 rounded-full bg-current" /> Alterações não salvas
              </Selo>
            )}
            {id && (
              <Link
                to="/producoes/nova"
                search={{ fichaId: id }}
                className={classeBotao(
                  "contorno",
                  "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
                )}
                disabled={alterado || !e.ativo}
                title={alterado ? "Salve a ficha antes" : !e.ativo ? "Ficha desativada" : undefined}
              >
                <Factory /> Registrar produção
              </Link>
            )}
            {id && (
              <BotaoImprimir
                dica={alterado ? "Salve a ficha antes de imprimir" : "Imprimir relatório da ficha"}
                desabilitado={alterado}
                carregando={imprimindo !== null}
                onImprimir={() => void imprimirFicha(id)}
              />
            )}
            {id && producoes.length === 0 && (
              <button
                onClick={apagar}
                className={classeBotao("perigo")}
                disabled={excluir.isPending}
              >
                <Trash2 /> Excluir
              </button>
            )}
            <LoadingButton
              ref={botaoSalvar}
              variant="brand"
              onClick={gravar}
              loading={salvar.isPending}
              loadingText="Salvando…"
              icon={<Check />}
              title="Salvar ficha (Ctrl+S)"
            >
              Salvar ficha
            </LoadingButton>
          </>
        }
      />

      {erros.length > 0 && (
        // A margem do scroll desconta a barra superior fixa.
        <div ref={caixaErros} className="scroll-mt-[calc(var(--spacing-topbar)+1rem)]">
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
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Secao
            rotulo="Produto final"
            descricao="O que esta ficha produz"
            icone={Package}
            destaque
          >
            <div className="grid gap-5 px-5 py-5 md:grid-cols-[1fr_auto]">
              <div className="min-w-0">
                {e.produto ? (
                  <div className="flex items-start justify-between gap-4 rounded-lg border border-[#e6e9f4] bg-[#fafbfe] px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Selo tom="marca">Cód. {e.produto.codigo}</Selo>
                        <Selo>{e.produto.unidade}</Selo>
                      </div>
                      <div className="mt-1.5 text-title-sm font-semibold break-words text-brand-navy">
                        {e.produto.descricao}
                      </div>
                      <div className="mt-0.5 text-meta text-brand-muted">
                        Preço de venda no ERP:{" "}
                        <span className="font-semibold text-brand-ink tabular-nums">
                          {moedaUnitaria(e.produto.venda)}
                        </span>
                        {e.produto.custo !== null && e.produto.custo > 0 && (
                          <> · custo cadastrado no ERP: {moedaUnitaria(e.produto.custo)}</>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => up({ produto: null })}
                      className={classeBotao("contorno", "h-control-sm shrink-0 px-3")}
                    >
                      Trocar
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
                <div className="mt-3 flex items-start gap-2">
                  <Checkbox
                    id="ficha-ativa"
                    className="mt-0.5"
                    checked={e.ativo}
                    onCheckedChange={(v) => up({ ativo: v === true })}
                  />
                  <Label
                    htmlFor="ficha-ativa"
                    className="block cursor-pointer text-ui leading-snug font-normal"
                  >
                    <span className="font-medium text-brand-ink">Ficha ativa</span>{" "}
                    <span className="text-brand-muted">
                      (desative em vez de excluir quando já houver produções)
                    </span>
                  </Label>
                </div>
              </div>
              <div className="grid grid-cols-[130px_90px] gap-3 self-start">
                <Campo rotulo="Rendimento" dica="por receita / lote">
                  <NumeroInput
                    valor={e.rendimento}
                    onChange={(v) => up({ rendimento: v })}
                    casas={CASAS_QUANTIDADE}
                    fixo
                    ariaLabel="Rendimento"
                  />
                </Campo>
                <Campo rotulo="Unidade">
                  <input
                    className={cn(classeEntrada, "uppercase")}
                    maxLength={10}
                    value={e.unidadeRendimento}
                    onChange={(ev) => up({ unidadeRendimento: ev.target.value.toUpperCase() })}
                  />
                </Campo>
              </div>
            </div>
            <div className={tabela.rodape}>
              Produto preparado um a um (ex.: cachorro-quente) rende 1 UN; receita em lote (ex.:
              pão) rende o total do lote, como 200 UN.
            </div>
          </Secao>

          <Secao
            rotulo="Composição"
            descricao="Ingredientes e matérias-primas de uma receita"
            icone={Wheat}
            direita={
              <Selo tom="marca" className="text-meta">
                {e.itens.length} {e.itens.length === 1 ? "item" : "itens"}
              </Selo>
            }
          >
            {e.itens.length > 0 && (
              <div className="overflow-x-auto">
                <table className={cn(tabela.tabela, "min-w-[780px]")}>
                  <thead>
                    <tr className={tabela.cabeca}>
                      <th className={cn(tabela.th, "pl-5")}>Insumo</th>
                      <th className={cn(tabela.th, "w-28 px-2 text-right")}>Quantidade</th>
                      <th className={cn(tabela.th, "w-20 px-2")}>Un. receita</th>
                      <th className={cn(tabela.th, "w-40 px-2")}>Conversão</th>
                      <th className={cn(tabela.th, "w-32 px-2 text-right")}>Custo / un. ERP</th>
                      <th className={cn(tabela.th, "w-28 px-3 text-right")}>Custo na receita</th>
                      <th className="w-9" />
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
                    <tr className="h-row border-t border-[#e6e9f4] bg-[#f6f7fb]">
                      <td
                        colSpan={5}
                        className="px-3 text-right text-meta font-semibold text-brand-muted"
                      >
                        Custo total da composição
                      </td>
                      <td className="px-3 text-right text-ui-lg font-semibold text-brand-navy tabular-nums">
                        {moeda(previsto.custoTotal)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <div
              className={cn(
                "flex flex-wrap items-center gap-3 px-5 py-3",
                e.itens.length > 0 && "border-t border-[#eef0f7]",
              )}
            >
              <ProdutoBusca
                className="min-w-[280px] flex-1"
                placeholder="Adicionar insumo do catálogo (descrição, código ou código de barras)"
                excluir={e.produto ? [e.produto.codigo] : []}
                onEscolher={adicionarDoCatalogo}
              />
              <button onClick={adicionarAvulso} className={classeBotao("contorno")}>
                <PackagePlus /> Item avulso
              </button>
            </div>
            <div className={tabela.rodape}>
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
            onPctAdicional={(idPct, v) => {
              const { [idPct]: _antes, ...outros } = e.pcts.pctsAdicionais;
              up({
                pcts: {
                  ...e.pcts,
                  pctsAdicionais: v === null ? outros : { ...outros, [idPct]: v },
                },
              });
            }}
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

          <Secao rotulo="Observações" descricao="Modo de preparo e cuidados" icone={NotebookPen}>
            <div className="p-5">
              <textarea
                className={cn(classeTextoLongo, "min-h-24 resize-y")}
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
        <aside className="space-y-4 xl:sticky xl:top-[calc(var(--spacing-topbar)+1.25rem)]">
          <Secao rotulo="Resumo dos custos" icone={Receipt}>
            <div className="divide-y divide-[#eef0f7]">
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
          <Secao rotulo="Preço e lucratividade" icone={Tag} destaque>
            <div className="divide-y divide-[#eef0f7]">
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
            <Secao rotulo="Última produção" descricao={fmtData(ultima.data)} icone={History}>
              <div className="grid grid-cols-2 divide-x divide-[#eef0f7]">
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

      {/* Com alterações pendentes, o "Salvar" fica sempre à mão no rodapé, em qualquer ponto da rolagem. */}
      {alterado && (
        <div
          data-barra-salvar
          className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-[#e6e9f4] bg-white/95 py-2.5 pr-2.5 pl-4 shadow-[0_12px_32px_-12px_rgba(16,28,69,0.35)] backdrop-blur-sm animate-in fade-in-0 slide-in-from-bottom-3"
        >
          <p className="flex items-center gap-2 text-ui font-medium text-brand-ink">
            <span className="size-2 rounded-full bg-[#f59e0b]" aria-hidden="true" />
            Alterações não salvas
            <span className="hidden font-normal text-brand-muted sm:inline">
              · Ctrl+S para salvar
            </span>
          </p>
          <LoadingButton
            variant="brand"
            onClick={gravar}
            loading={salvar.isPending}
            loadingText="Salvando…"
            icon={<Check />}
          >
            Salvar ficha
          </LoadingButton>
        </div>
      )}
      {dialogo}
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
    <tr className="border-t border-[#eef0f7] align-top transition-colors hover:bg-[#fafbfe]">
      <td className="py-2 pr-2 pl-5">
        {avulso ? (
          <div className="min-w-[180px]">
            <input
              className={cn(classeCampo, "h-control-sm")}
              placeholder="Ex.: gás, embalagem, mão de obra"
              maxLength={255}
              value={i.descricao}
              aria-label="Descrição do item avulso"
              onChange={(ev) => onAlterar({ descricao: ev.target.value })}
            />
            <Selo className="mt-1">Item avulso</Selo>
          </div>
        ) : (
          <div className="min-w-[180px] pt-1">
            <div className="leading-snug font-medium text-brand-ink">{i.descricao}</div>
            <div className="text-meta text-brand-subtle tabular-nums">Código {i.produtoCodigo}</div>
          </div>
        )}
        {unidadeMudou && (
          <div className="mt-1 text-meta text-warning">
            A unidade no ERP mudou de {i.unidadeErp} para {i.unidadeErpAtual}: confira a conversão.
          </div>
        )}
        {!avulso && i.custoManual === null && (i.custoImportado ?? 0) === 0 && (
          <div className="mt-1 text-meta text-destructive">
            Custo zero no ERP — informe o custo.
          </div>
        )}
      </td>
      <td className="px-2 py-2">
        <NumeroInput
          valor={i.quantidade}
          onChange={(v) => onAlterar({ quantidade: v })}
          casas={CASAS_QUANTIDADE}
          fixo
          ariaLabel="Quantidade"
          compacto
        />
      </td>
      <td className="px-2 py-2">
        <input
          className={cn(classeCampo, "h-control-sm uppercase")}
          list={listaId}
          maxLength={10}
          value={i.unidade}
          aria-label="Unidade na receita"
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
          <div className="mb-1.5 flex items-center gap-1.5 text-meta whitespace-nowrap text-brand-muted">
            custo por
            <input
              className={cn(classeCampo, "h-7 w-16 px-2 uppercase")}
              aria-label="Unidade do custo"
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
          <div className="flex min-h-control-sm items-center text-meta text-brand-muted">
            {auto === 1 ? "mesma unidade" : `1 ${i.unidadeErp} = ${numero(auto)} ${i.unidade}`}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-meta text-brand-muted">
            <span className="shrink-0">1 {i.unidadeErp} =</span>
            <NumeroInput
              className="w-[4.5rem]"
              valor={i.fatorConversao}
              onChange={(v) => onAlterar({ fatorConversao: v })}
              ariaLabel="Fator de conversão"
              compacto
            />
            <span className="shrink-0">{i.unidade || "?"}</span>
          </div>
        )}
      </td>
      <td className="px-2 py-2 text-right">
        {avulso || i.editandoCusto ? (
          <div>
            <div className="flex items-center gap-1">
              <NumeroInput
                className="flex-1"
                valor={i.custoManual}
                onChange={(v) => onAlterar({ custoManual: v })}
                placeholder={avulso ? "custo" : moedaUnitaria(i.custoImportado)}
                ariaLabel="Custo por unidade do ERP"
                compacto
              />
              {!avulso && (
                <button
                  title="Voltar ao custo importado"
                  aria-label="Voltar ao custo importado"
                  onClick={() => onAlterar({ custoManual: null, editandoCusto: false })}
                  className="focus-ring grid size-7 shrink-0 place-items-center rounded-md text-brand-muted hover:bg-[#eef2ff] hover:text-brand-blue"
                >
                  <RotateCcw className="size-3.5" />
                </button>
              )}
            </div>
            {!avulso && (
              <div className="mt-1 text-meta text-brand-subtle">
                importado {moedaUnitaria(i.custoImportado)}
              </div>
            )}
          </div>
        ) : (
          <button
            className="group focus-ring inline-flex min-h-control-sm items-center gap-1.5 rounded-md px-1.5 tabular-nums hover:bg-[#f1f3fd]"
            title="Digitar outro custo para esta ficha"
            onClick={() => onAlterar({ editandoCusto: true })}
          >
            <span
              className={cn(
                "font-medium",
                i.custoManual !== null ? "text-brand-blue" : "text-brand-ink",
              )}
            >
              {moedaUnitaria(custoUnitarioErp(i))}
            </span>
            <span className="text-meta text-brand-subtle">/{i.unidadeErp}</span>
            <Pencil className="size-3 text-brand-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
          </button>
        )}
      </td>
      <td className="px-3 py-2 text-right">
        <div className="flex min-h-control-sm items-center justify-end font-semibold text-brand-navy tabular-nums">
          {moeda(custo, custo > 0 && custo < 0.1 ? 4 : 2)}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#eef0f7]">
            <div
              className="h-full rounded-full bg-gradient-brand"
              style={{ width: `${Math.min(100, participacao)}%` }}
            />
          </div>
          <span className="w-10 text-right text-micro text-brand-subtle tabular-nums">
            {pct(participacao)}
          </span>
        </div>
      </td>
      <td className="py-2 pr-3 pl-1 text-center">
        <button
          onClick={onRemover}
          className="focus-ring grid size-control-sm place-items-center rounded-md text-brand-muted transition-colors hover:bg-[#fdecec] hover:text-destructive"
          aria-label="Remover insumo"
          title="Remover insumo"
        >
          <X className="size-4" />
        </button>
      </td>
    </tr>
  );
}

// ── Formação de preço ────────────────────────────────────────────────

const CORES_PARTES: Record<string, string> = {
  custo: "bg-[#2563eb]",
  impostosPct: "bg-[#e5484d]",
  cartaoPct: "bg-[#f59e0b]",
  comissaoPct: "bg-[#8b5cf6]",
  outrasPct: "bg-[#94a3b8]",
  despesasAdmPct: "bg-[#06b6d4]",
  margemPct: "bg-[#16a34a]",
};
// Cores dos percentuais adicionais, na ordem em que a loja os cadastrou.
const CORES_ADICIONAIS = [
  "bg-[#ec4899]",
  "bg-[#14b8a6]",
  "bg-[#a16207]",
  "bg-[#6366f1]",
  "bg-[#84cc16]",
  "bg-[#f97316]",
];
const corDaParte = (chave: string, adicionais: Percentuais["pctsAdicionais"]) => {
  const n = adicionais.findIndex((a) => chaveAdicional(a.id) === chave);
  return n >= 0 ? CORES_ADICIONAIS[n % CORES_ADICIONAIS.length] : CORES_PARTES[chave];
};

/** Uma linha de percentual: valor próprio da ficha ou o padrão da loja. */
function LinhaPct({
  rotulo,
  detalhe,
  cor,
  destaque,
  valor,
  padrao,
  emReais,
  onChange,
}: {
  rotulo: string;
  detalhe?: string;
  cor: string | undefined;
  destaque?: boolean;
  valor: number | null;
  padrao: number;
  emReais: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <div className="grid grid-cols-[1fr_92px_68px] items-center gap-2">
      <div className="min-w-0">
        <div className="flex items-start gap-1.5">
          <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", cor)} />
          <span
            className={cn(
              "text-ui leading-snug",
              destaque ? "font-semibold text-brand-navy" : "font-medium text-brand-ink",
            )}
          >
            {rotulo}
          </span>
        </div>
        <div className="pl-3.5 text-micro text-brand-subtle">
          {detalhe && <>{detalhe} · </>}
          {valor !== null ? (
            <button
              className="focus-ring inline-flex items-center gap-1 rounded-sm font-medium text-brand-blue hover:underline"
              onClick={() => onChange(null)}
            >
              <RotateCcw className="size-3" /> padrão da loja {pct(padrao)}
            </button>
          ) : (
            "padrão da loja"
          )}
        </div>
      </div>
      <NumeroInput
        valor={valor}
        onChange={onChange}
        placeholder={pct(padrao).replace("%", "")}
        sufixo="%"
        casas={3}
        ariaLabel={rotulo}
        compacto
      />
      <div className="text-right text-meta text-brand-muted tabular-nums">
        {moedaUnitaria(emReais)}
      </div>
    </div>
  );
}

function Precificacao({
  pcts,
  padrao,
  onPct,
  onPctAdicional,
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
  padrao: Percentuais;
  onPct: (k: ChavePct, v: number | null) => void;
  onPctAdicional: (id: string, v: number | null) => void;
  custoBase: number | null;
  unidade: string;
  sugerido: ReturnType<typeof resumoFicha>["sugerido"];
  pctsEfetivos: Percentuais;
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
      rotulo="Formação do preço de venda"
      descricao="Percentuais sobre o preço e o preço que cobre todos eles"
      icone={BadgePercent}
      direita={
        <div className="flex items-center gap-2">
          <span className="text-meta text-brand-muted">Custo base</span>
          <div
            role="radiogroup"
            aria-label="Custo base"
            className="inline-flex rounded-lg bg-[#f1f3f9] p-0.5"
          >
            {(["previsto", "real"] as const).map((b) => (
              <button
                key={b}
                role="radio"
                aria-checked={baseCusto === b}
                disabled={b === "real" && !podeReal}
                onClick={() => onBaseCusto(b)}
                title={
                  b === "real" && !podeReal
                    ? "Registre uma produção para usar o custo real"
                    : undefined
                }
                className={cn(
                  "focus-ring h-7 rounded-md px-3 text-meta font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                  baseCusto === b
                    ? "bg-white text-brand-blue shadow-[0_1px_2px_rgba(16,28,69,0.12)]"
                    : "text-brand-muted hover:text-brand-ink",
                )}
              >
                {b === "previsto" ? "Previsto" : "Real médio"}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <div className="grid gap-0 lg:grid-cols-2 lg:divide-x lg:divide-[#eef0f7]">
        {/* Percentuais */}
        <div className="px-5 py-4">
          <div className="mb-3 text-meta font-semibold text-brand-ink">
            Percentuais sobre o preço de venda
          </div>
          <div className="space-y-2.5">
            {CHAVES_PCT.filter((k) => k !== "margemPct").map((k) => (
              <LinhaPct
                key={k}
                rotulo={ROTULO_PCT[k]}
                cor={CORES_PARTES[k]}
                valor={pcts[k]}
                padrao={padrao[k]}
                emReais={preco !== null ? (preco * pctsEfetivos[k]) / 100 : null}
                onChange={(v) => onPct(k, v)}
              />
            ))}
            {pctsEfetivos.pctsAdicionais.map((a) => (
              <LinhaPct
                key={a.id}
                rotulo={a.nome}
                detalhe={a.tipo === "fixa" ? "despesa fixa" : "despesa variável"}
                cor={corDaParte(chaveAdicional(a.id), pctsEfetivos.pctsAdicionais)}
                valor={pcts.pctsAdicionais[a.id] ?? null}
                padrao={padrao.pctsAdicionais.find((x) => x.id === a.id)?.pct ?? 0}
                emReais={preco !== null ? (preco * a.pct) / 100 : null}
                onChange={(v) => onPctAdicional(a.id, v)}
              />
            ))}
            <LinhaPct
              rotulo={ROTULO_PCT.margemPct}
              cor={CORES_PARTES["margemPct"]}
              destaque
              valor={pcts.margemPct}
              padrao={padrao.margemPct}
              emReais={preco !== null ? (preco * pctsEfetivos.margemPct) / 100 : null}
              onChange={(v) => onPct("margemPct", v)}
            />
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-[#eef0f7] pt-2.5 text-ui">
            <span className="text-brand-muted">Soma dos percentuais</span>
            <span
              className={cn(
                "font-semibold tabular-nums",
                sugerido && !sugerido.viavel ? "text-destructive" : "text-brand-navy",
              )}
            >
              {pct(sugerido?.somaPct ?? null, 2)}
            </span>
          </div>
        </div>

        {/* Resultado */}
        <div className="border-t border-[#eef0f7] px-5 py-4 lg:border-t-0">
          <div className="rounded-xl border border-[#dfe6ff] bg-[#f5f8ff] px-4 py-3.5">
            <div className="text-meta font-medium text-brand-muted">
              Preço sugerido por {unidade}
            </div>
            <div
              className={cn(
                "mt-0.5 font-display text-[2rem] leading-tight font-semibold tracking-[-0.02em] tabular-nums",
                preco !== null ? "text-gradient-brand" : "text-brand-muted",
              )}
            >
              {preco !== null ? moedaUnitaria(preco) : "—"}
            </div>
            <div className="mt-1 text-meta text-brand-subtle">
              {sugerido?.viavel && custoBase !== null
                ? `${moedaUnitaria(custoBase)} ÷ (1 − ${pct(sugerido.somaPct, 2)}) · markup ${numero(sugerido.markup, 2, 3)}`
                : sugerido && !sugerido.viavel
                  ? "Os percentuais somam 100% ou mais: nenhum preço cobre os custos."
                  : "Monte a composição para calcular."}
            </div>
          </div>

          {partes.length > 0 && preco !== null && (
            <div className="mt-4">
              <div className="flex h-2.5 w-full gap-px overflow-hidden rounded-full bg-[#eef0f7]">
                {partes.map((p) => (
                  <div
                    key={p.chave}
                    className={corDaParte(p.chave, pctsEfetivos.pctsAdicionais)}
                    style={{ width: `${Math.max(0, (p.valor / preco) * 100)}%` }}
                    title={`${p.rotulo}: ${moedaUnitaria(p.valor)}`}
                  />
                ))}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-x-5 gap-y-1 text-meta">
                {partes.map((p) => (
                  <div key={p.chave} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 text-brand-muted">
                      <span
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          corDaParte(p.chave, pctsEfetivos.pctsAdicionais),
                        )}
                      />
                      <span className="truncate">{p.rotulo}</span>
                    </span>
                    <span className="font-medium text-brand-ink tabular-nums">
                      {pct((p.valor / preco) * 100)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Simulação */}
          <div className="mt-5 border-t border-[#eef0f7] pt-4">
            <div className="flex flex-wrap items-end gap-3">
              <Campo rotulo="Simular preço de venda" className="w-40">
                <NumeroInput
                  valor={precoSimulado}
                  onChange={onPrecoSimulado}
                  casas={2}
                  ariaLabel="Preço simulado"
                />
              </Campo>
              <div className="flex flex-wrap gap-1.5">
                {precoErp !== null && (
                  <button
                    className={classeBotao("contorno", "h-control-sm px-2.5 text-meta")}
                    onClick={() => onPrecoSimulado(precoErp)}
                  >
                    Usar preço do ERP
                  </button>
                )}
                {preco !== null && (
                  <button
                    className={classeBotao("contorno", "h-control-sm px-2.5 text-meta")}
                    onClick={() => onPrecoSimulado(Math.round(preco * 100) / 100)}
                  >
                    Usar sugerido
                  </button>
                )}
              </div>
            </div>
            {simulacao && (
              <div className="mt-3 grid grid-cols-3 divide-x divide-[#eef0f7] overflow-hidden rounded-xl border border-[#e6e9f4] [&>div]:px-3.5">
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
              <div className="mt-2 text-meta text-brand-subtle">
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
      rotulo="Produções desta ficha"
      descricao="Previsto × realizado"
      icone={Factory}
      direita={
        <Selo tom="marca" className="text-meta">
          {producoes.length} {producoes.length === 1 ? "registro" : "registros"}
        </Selo>
      }
    >
      {producoes.length === 0 ? (
        <div className="px-5 py-5 text-ui text-brand-muted">
          Nenhuma produção registrada. Use{" "}
          <span className="font-semibold text-brand-ink">Registrar produção</span> para lançar o
          consumo real e quanto rendeu.
        </div>
      ) : (
        <div className="max-h-[420px] overflow-auto">
          <table className={tabela.tabela}>
            <thead className="sticky top-0 z-10">
              <tr className={tabela.cabeca}>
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
                  <th key={h} className={cn(tabela.th, n === 0 ? "pl-5" : "text-right")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {producoes.map((p) => {
                const res = resultadoDe(p);
                return (
                  <tr key={p.id} className={cn(tabela.linha, "hover:bg-[#f8f9fd]")}>
                    <td className={cn(tabela.td, "pl-5")}>
                      <Link
                        to="/producoes/$id"
                        params={{ id: p.id }}
                        className="focus-ring rounded-sm font-medium text-brand-blue hover:underline"
                      >
                        {fmtData(p.data)}
                      </Link>
                    </td>
                    <td className={cn(tabela.td, "text-right tabular-nums")}>{numero(p.lotes)}</td>
                    <td className={cn(tabela.td, "text-right tabular-nums")}>
                      {numero(p.quantidadePrevista)} {p.unidade}
                    </td>
                    <td className={cn(tabela.td, "text-right tabular-nums")}>
                      {numero(p.quantidadeProduzida)} {p.unidade}
                    </td>
                    <td
                      className={cn(
                        tabela.td,
                        "text-right font-medium tabular-nums",
                        corTom[tomVariacao(res.variacaoRendimentoPct, true)],
                      )}
                    >
                      {pct(res.variacaoRendimentoPct, 1, true)}
                    </td>
                    <td className={cn(tabela.td, "text-right tabular-nums")}>
                      {moeda(p.custoReal)}
                    </td>
                    <td className={cn(tabela.td, "text-right font-medium tabular-nums")}>
                      {moedaUnitaria(res.custoUnitarioReal)}
                    </td>
                    <td
                      className={cn(
                        tabela.td,
                        "text-right font-medium tabular-nums",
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

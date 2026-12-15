// Regras de cálculo da ficha técnica, da produção e da formação de preço.
// Funções puras (sem React nem API) para serem testadas e reaproveitadas nas telas.

// ── Conversão de unidades ────────────────────────────────────────────

// Unidades com conversão fixa: o fator sai sozinho (KG → G = 1000, L → ML = 1000).
// UN, CX, PCT, KIT... dependem do produto e pedem um fator informado na ficha.
const FIXAS: Record<string, { familia: "massa" | "volume"; base: number }> = {
  KG: { familia: "massa", base: 1000 },
  G: { familia: "massa", base: 1 },
  GR: { familia: "massa", base: 1 },
  MG: { familia: "massa", base: 0.001 },
  L: { familia: "volume", base: 1000 },
  LT: { familia: "volume", base: 1000 },
  ML: { familia: "volume", base: 1 },
};

export const normalizarUnidade = (u: string) => u.trim().toUpperCase();

/**
 * Quantas unidades da receita cabem em 1 unidade do ERP, quando dá para saber sem perguntar.
 * null = conversão depende do produto (ex.: 1 CX = 12 UN) e precisa ser informada.
 */
export function fatorAutomatico(unidadeErp: string, unidadeReceita: string): number | null {
  const erp = normalizarUnidade(unidadeErp);
  const receita = normalizarUnidade(unidadeReceita);
  if (erp === receita) return 1;
  const a = FIXAS[erp];
  const b = FIXAS[receita];
  if (a && b && a.familia === b.familia) return a.base / b.base;
  return null;
}

/** Unidades da receita que fazem sentido para um insumo vendido em `unidadeErp`. */
export function unidadesSugeridas(unidadeErp: string): string[] {
  const erp = normalizarUnidade(unidadeErp);
  const fixa = FIXAS[erp];
  if (!fixa) return [erp, "UN"].filter((u, i, a) => a.indexOf(u) === i);
  const mesmas = Object.entries(FIXAS)
    .filter(([u, f]) => f.familia === fixa.familia && u !== "GR" && u !== "LT")
    .map(([u]) => u);
  return [erp, ...mesmas.filter((u) => u !== erp)];
}

// ── Custo da ficha ───────────────────────────────────────────────────

export type ItemCusto = {
  quantidade: number; // na unidade da receita
  fatorConversao: number; // unidades da receita em 1 unidade do ERP
  custoManual: number | null; // por unidade do ERP
  custoImportado: number | null; // por unidade do ERP (catálogo)
};

/** Custo por unidade do ERP que vale para o item: o digitado, senão o importado. */
export const custoUnitarioErp = (i: Pick<ItemCusto, "custoManual" | "custoImportado">) =>
  i.custoManual ?? i.custoImportado ?? 0;

/** Custo do insumo na receita = quantidade ÷ fator × custo por unidade do ERP. */
export function custoDoItem(i: ItemCusto): number {
  if (!(i.fatorConversao > 0)) return 0;
  return (i.quantidade / i.fatorConversao) * custoUnitarioErp(i);
}

export const custoDaReceita = (itens: ItemCusto[]) => itens.reduce((s, i) => s + custoDoItem(i), 0);

export const custoPorUnidade = (custoTotal: number, rendimento: number) =>
  rendimento > 0 ? custoTotal / rendimento : null;

// ── Formação de preço ────────────────────────────────────────────────

export const CHAVES_PCT = [
  "impostosPct",
  "cartaoPct",
  "comissaoPct",
  "outrasPct",
  "despesasAdmPct",
  "margemPct",
] as const;
export type ChavePct = (typeof CHAVES_PCT)[number];

/**
 * Variável: cresce com a venda e sai da margem de contribuição (como impostos e cartão).
 * Fixa: paga a estrutura da loja (como as despesas administrativas).
 */
export type TipoPctAdicional = "variavel" | "fixa";
/** Percentual que a loja inclui além dos fixos (frete, royalties…), também sobre o preço. */
export type PctAdicional = { id: string; nome: string; pct: number; tipo: TipoPctAdicional };

export type Percentuais = Record<ChavePct, number> & { pctsAdicionais: PctAdicional[] };
/** Na ficha: null (ou ausente nos adicionais) = usa o padrão da loja. */
export type PercentuaisFicha = Record<ChavePct, number | null> & {
  pctsAdicionais: Record<string, number>;
};

export const ROTULO_PCT: Record<ChavePct, string> = {
  impostosPct: "Impostos sobre a venda",
  cartaoPct: "Taxas de cartão e meios de pagamento",
  comissaoPct: "Comissões",
  outrasPct: "Outras despesas variáveis",
  despesasAdmPct: "Despesas administrativas",
  margemPct: "Margem de lucro desejada",
};

export const ROTULO_CURTO_PCT: Record<ChavePct, string> = {
  impostosPct: "Impostos",
  cartaoPct: "Cartão",
  comissaoPct: "Comissão",
  outrasPct: "Outras variáveis",
  despesasAdmPct: "Desp. adm.",
  margemPct: "Lucro",
};

/**
 * Percentual da ficha quando informado, senão o padrão da loja. Os adicionais são os da
 * loja (o valor próprio de um adicional que a loja apagou não vale mais).
 */
export function percentuaisEfetivos(ficha: PercentuaisFicha, padrao: Percentuais): Percentuais {
  const proprios = ficha.pctsAdicionais ?? {};
  return {
    ...(Object.fromEntries(CHAVES_PCT.map((k) => [k, ficha[k] ?? padrao[k]])) as Record<
      ChavePct,
      number
    >),
    pctsAdicionais: (padrao.pctsAdicionais ?? []).map((a) => ({
      ...a,
      pct: proprios[a.id] ?? a.pct,
    })),
  };
}

const somaAdicionais = (p: Percentuais, tipo?: TipoPctAdicional) =>
  (p.pctsAdicionais ?? []).reduce((s, a) => (!tipo || a.tipo === tipo ? s + a.pct : s), 0);

/** Despesas que variam com a venda (saem da margem de contribuição). */
export const pctVariaveis = (p: Percentuais) =>
  p.impostosPct + p.cartaoPct + p.comissaoPct + p.outrasPct + somaAdicionais(p, "variavel");

/** Despesas fixas da estrutura: as administrativas e os adicionais do tipo fixa. */
export const pctFixos = (p: Percentuais) => p.despesasAdmPct + somaAdicionais(p, "fixa");

export const somaPercentuais = (p: Percentuais) =>
  CHAVES_PCT.reduce((s, k) => s + p[k], 0) + somaAdicionais(p);

export type PrecoSugerido = {
  viavel: boolean; // soma dos percentuais abaixo de 100%
  somaPct: number;
  preco: number | null;
  /** Multiplicador sobre o custo (1 ÷ (1 − soma)). */
  markup: number | null;
};

/**
 * Preço sugerido pelo markup divisor: todos os percentuais incidem sobre o preço de venda,
 * então preço = custo ÷ (1 − soma). Somar os percentuais ao custo (custo × 1,35) entrega
 * menos margem do que a pedida.
 */
export function precoSugerido(custoUnitario: number, p: Percentuais): PrecoSugerido {
  const somaPct = somaPercentuais(p);
  if (somaPct >= 100) return { viavel: false, somaPct, preco: null, markup: null };
  const markup = 1 / (1 - somaPct / 100);
  return { viavel: true, somaPct, preco: custoUnitario * markup, markup };
}

export type AnalisePreco = {
  preco: number;
  custo: number;
  variaveis: number;
  margemContribuicao: number;
  margemContribuicaoPct: number;
  /** Despesas administrativas e adicionais fixos. */
  despesasAdm: number;
  lucro: number;
  lucroPct: number;
};

/** Resultado de vender a `preco` uma unidade que custa `custo`. */
export function analisarPreco(preco: number, custo: number, p: Percentuais): AnalisePreco | null {
  if (!(preco > 0)) return null;
  const variaveis = (preco * pctVariaveis(p)) / 100;
  const margemContribuicao = preco - custo - variaveis;
  const despesasAdm = (preco * pctFixos(p)) / 100;
  const lucro = margemContribuicao - despesasAdm;
  return {
    preco,
    custo,
    variaveis,
    margemContribuicao,
    margemContribuicaoPct: (margemContribuicao / preco) * 100,
    despesasAdm,
    lucro,
    lucroPct: (lucro / preco) * 100,
  };
}

/** Chave de um percentual adicional na composição do preço. */
export const chaveAdicional = (id: string) => `adicional:${id}`;

export type ParteDoPreco = { chave: string; rotulo: string; valor: number };

/**
 * Partes do preço de venda (para a barra de composição): custo, despesas variáveis (com os
 * adicionais variáveis), fixas (com os adicionais fixos) e o lucro.
 */
export function composicaoDoPreco(preco: number, custo: number, p: Percentuais): ParteDoPreco[] {
  const fixo = (k: ChavePct) => ({
    chave: k as string,
    rotulo: ROTULO_CURTO_PCT[k],
    valor: (preco * p[k]) / 100,
  });
  const adicionais = (tipo: TipoPctAdicional) =>
    (p.pctsAdicionais ?? [])
      .filter((a) => a.tipo === tipo)
      .map((a) => ({ chave: chaveAdicional(a.id), rotulo: a.nome, valor: (preco * a.pct) / 100 }));
  const partes: ParteDoPreco[] = [
    { chave: "custo", rotulo: "Custo", valor: custo },
    ...(["impostosPct", "cartaoPct", "comissaoPct", "outrasPct"] as const).map(fixo),
    ...adicionais("variavel"),
    fixo("despesasAdmPct"),
    ...adicionais("fixa"),
    fixo("margemPct"),
  ];
  // No preço sugerido as partes fecham exatamente; num preço qualquer o "lucro" é o que sobra.
  const semLucro = partes.filter((x) => x.chave !== "margemPct").reduce((s, x) => s + x.valor, 0);
  return partes.map((x) => (x.chave === "margemPct" ? { ...x, valor: preco - semLucro } : x));
}

// ── Produção e rendimento ────────────────────────────────────────────

export type NumerosProducao = {
  quantidadePrevista: number;
  quantidadeProduzida: number;
  custoPrevisto: number;
  custoReal: number;
};

export type ResultadoProducao = {
  custoUnitarioPrevisto: number | null;
  custoUnitarioReal: number | null;
  /** (produzido − previsto) ÷ previsto, em %. Negativo = rendeu menos. */
  variacaoRendimentoPct: number | null;
  /** Rendimento abaixo do previsto, em % (0 quando rendeu igual ou mais). */
  perdaPct: number | null;
  /** Diferença do custo por unidade real sobre o previsto, em %. */
  variacaoCustoUnitarioPct: number | null;
  /** Diferença do custo do lote (consumo real × previsto), em %. */
  variacaoConsumoPct: number | null;
};

export function resultadoProducao(p: NumerosProducao): ResultadoProducao {
  const custoUnitarioPrevisto =
    p.quantidadePrevista > 0 ? p.custoPrevisto / p.quantidadePrevista : null;
  const custoUnitarioReal = p.quantidadeProduzida > 0 ? p.custoReal / p.quantidadeProduzida : null;
  const variacaoRendimentoPct =
    p.quantidadePrevista > 0
      ? ((p.quantidadeProduzida - p.quantidadePrevista) / p.quantidadePrevista) * 100
      : null;
  return {
    custoUnitarioPrevisto,
    custoUnitarioReal,
    variacaoRendimentoPct,
    perdaPct: variacaoRendimentoPct === null ? null : Math.max(0, -variacaoRendimentoPct),
    variacaoCustoUnitarioPct:
      custoUnitarioPrevisto && custoUnitarioReal !== null
        ? ((custoUnitarioReal - custoUnitarioPrevisto) / custoUnitarioPrevisto) * 100
        : null,
    variacaoConsumoPct:
      p.custoPrevisto > 0 ? ((p.custoReal - p.custoPrevisto) / p.custoPrevisto) * 100 : null,
  };
}

/**
 * Custo por unidade "real" de hoje: o previsto com os preços atuais, corrigido pelo consumo
 * e pelo rendimento médios das produções registradas (soma de todas, não média de médias).
 * null sem produção com quantidade produzida.
 */
export function custoUnitarioRealMedio(
  custoUnitarioPrevistoAtual: number,
  producoes: NumerosProducao[],
): number | null {
  const soma = producoes.reduce(
    (s, p) => ({
      prevista: s.prevista + p.quantidadePrevista,
      produzida: s.produzida + p.quantidadeProduzida,
      custoPrevisto: s.custoPrevisto + p.custoPrevisto,
      custoReal: s.custoReal + p.custoReal,
    }),
    { prevista: 0, produzida: 0, custoPrevisto: 0, custoReal: 0 },
  );
  if (!(soma.produzida > 0) || !(soma.custoPrevisto > 0)) return null;
  const fatorConsumo = soma.custoReal / soma.custoPrevisto;
  const fatorRendimento = soma.prevista / soma.produzida;
  return custoUnitarioPrevistoAtual * fatorConsumo * fatorRendimento;
}

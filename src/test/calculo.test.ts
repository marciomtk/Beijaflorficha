import { describe, expect, it } from "vitest";
import {
  analisarPreco,
  composicaoDoPreco,
  custoDaReceita,
  custoDoItem,
  custoPorUnidade,
  custoUnitarioRealMedio,
  fatorAutomatico,
  percentuaisEfetivos,
  precoSugerido,
  resultadoProducao,
  unidadesSugeridas,
  type Percentuais,
} from "@/lib/calculo";

// Exemplo da especificação: pão de sal com R$ 61,50 de ingredientes, rendendo 200 unidades.
const PCTS: Percentuais = {
  impostosPct: 6,
  cartaoPct: 3,
  comissaoPct: 0,
  outrasPct: 1,
  despesasAdmPct: 10,
  margemPct: 15,
  pctsAdicionais: [],
};

describe("conversão de unidades", () => {
  it("converte sozinho dentro de massa e volume", () => {
    expect(fatorAutomatico("KG", "G")).toBe(1000);
    expect(fatorAutomatico("kg", " g ")).toBe(1000);
    expect(fatorAutomatico("L", "ML")).toBe(1000);
    expect(fatorAutomatico("LT", "ML")).toBe(1000);
    expect(fatorAutomatico("G", "KG")).toBe(0.001);
    expect(fatorAutomatico("UN", "UN")).toBe(1);
  });

  it("pede o fator quando depende do produto", () => {
    expect(fatorAutomatico("CX", "UN")).toBeNull();
    expect(fatorAutomatico("UN", "G")).toBeNull();
    expect(fatorAutomatico("KG", "ML")).toBeNull();
  });

  it("sugere unidades da mesma família", () => {
    expect(unidadesSugeridas("KG")).toEqual(["KG", "G", "MG"]);
    expect(unidadesSugeridas("CX")).toEqual(["CX", "UN"]);
  });
});

describe("custo da ficha", () => {
  it("custo do item = quantidade ÷ fator × custo do ERP", () => {
    // 500 g de farinha a R$ 5,00 o KG
    expect(
      custoDoItem({ quantidade: 500, fatorConversao: 1000, custoManual: null, custoImportado: 5 }),
    ).toBe(2.5);
    // 2 salsichas de uma caixa com 12 a R$ 18,00
    expect(
      custoDoItem({ quantidade: 2, fatorConversao: 12, custoManual: null, custoImportado: 18 }),
    ).toBe(3);
  });

  it("custo digitado vale no lugar do importado", () => {
    expect(
      custoDoItem({ quantidade: 1, fatorConversao: 1, custoManual: 4, custoImportado: 9 }),
    ).toBe(4);
    expect(
      custoDoItem({ quantidade: 1, fatorConversao: 1, custoManual: null, custoImportado: null }),
    ).toBe(0);
  });

  it("soma os itens e divide pelo rendimento", () => {
    const itens = [
      { quantidade: 10, fatorConversao: 1, custoManual: null, custoImportado: 5 }, // 50
      { quantidade: 1150, fatorConversao: 1000, custoManual: null, custoImportado: 10 }, // 11,50
    ];
    expect(custoDaReceita(itens)).toBeCloseTo(61.5, 10);
    expect(custoPorUnidade(61.5, 200)).toBeCloseTo(0.3075, 10);
    expect(custoPorUnidade(61.5, 0)).toBeNull();
  });
});

describe("formação de preço", () => {
  it("divide pelo complemento dos percentuais (markup divisor)", () => {
    const custoReal = 61.5 / 190;
    const r = precoSugerido(custoReal, PCTS);
    expect(r.viavel).toBe(true);
    expect(r.somaPct).toBe(35);
    expect(r.preco!).toBeCloseTo(0.498, 3);
    expect(r.markup!).toBeCloseTo(1 / 0.65, 10);
    // No preço sugerido o lucro é exatamente a margem pedida.
    expect(analisarPreco(r.preco!, custoReal, PCTS)!.lucroPct).toBeCloseTo(15, 10);
  });

  it("somar os percentuais ao custo entrega menos lucro que o pedido", () => {
    const custo = 61.5 / 190;
    const ingenuo = analisarPreco(custo * 1.35, custo, PCTS)!;
    expect(ingenuo.lucroPct).toBeCloseTo(5.93, 2);
  });

  it("percentuais de 100% ou mais não têm preço", () => {
    const r = precoSugerido(1, { ...PCTS, margemPct: 80 });
    expect(r).toMatchObject({ viavel: false, preco: null });
  });

  it("usa o percentual da ficha e cai no padrão da loja", () => {
    const efetivos = percentuaisEfetivos(
      {
        impostosPct: null,
        cartaoPct: 0,
        comissaoPct: null,
        outrasPct: null,
        despesasAdmPct: null,
        margemPct: 20,
        pctsAdicionais: {},
      },
      PCTS,
    );
    expect(efetivos).toEqual({ ...PCTS, cartaoPct: 0, margemPct: 20 });
  });

  it("composição do preço fecha no preço", () => {
    const preco = precoSugerido(10, PCTS).preco!;
    const partes = composicaoDoPreco(preco, 10, PCTS);
    expect(partes.reduce((s, p) => s + p.valor, 0)).toBeCloseTo(preco, 10);
    expect(partes.find((p) => p.chave === "margemPct")!.valor).toBeCloseTo(preco * 0.15, 10);
  });

  it("margem de contribuição desconta só as despesas variáveis", () => {
    const a = analisarPreco(20, 8, PCTS)!;
    expect(a.variaveis).toBeCloseTo(2, 10); // 10% de 20
    expect(a.margemContribuicao).toBeCloseTo(10, 10);
    expect(a.lucro).toBeCloseTo(8, 10); // menos 10% de despesas adm.
    expect(a.lucroPct).toBeCloseTo(40, 10);
  });

  describe("percentuais adicionais", () => {
    const COM: Percentuais = {
      ...PCTS,
      pctsAdicionais: [
        { id: "frete", nome: "Frete", pct: 4, tipo: "variavel" },
        { id: "mkt", nome: "Marketing", pct: 1, tipo: "fixa" },
      ],
    };

    it("entram na soma e no preço sugerido", () => {
      const r = precoSugerido(10, COM);
      expect(r.somaPct).toBe(40);
      expect(r.preco!).toBeCloseTo(10 / 0.6, 10);
      expect(analisarPreco(r.preco!, 10, COM)!.lucroPct).toBeCloseTo(15, 10);
    });

    it("variável sai da margem de contribuição; fixa, do lucro", () => {
      const a = analisarPreco(20, 8, COM)!;
      expect(a.variaveis).toBeCloseTo(2.8, 10); // (10% + 4%) de 20
      expect(a.margemContribuicao).toBeCloseTo(9.2, 10);
      expect(a.despesasAdm).toBeCloseTo(2.2, 10); // (10% + 1%) de 20
      expect(a.lucro).toBeCloseTo(7, 10);
    });

    it("a ficha pode usar valor próprio; adicional que a loja apagou não vale", () => {
      const ficha = {
        impostosPct: null,
        cartaoPct: null,
        comissaoPct: null,
        outrasPct: null,
        despesasAdmPct: null,
        margemPct: null,
        pctsAdicionais: { frete: 2, apagado: 30 },
      };
      const efetivos = percentuaisEfetivos(ficha, COM);
      expect(efetivos.pctsAdicionais.map((a) => [a.nome, a.pct])).toEqual([
        ["Frete", 2],
        ["Marketing", 1],
      ]);
      expect(precoSugerido(10, efetivos).somaPct).toBe(38);
    });

    it("aparecem na composição do preço, que continua fechando", () => {
      const preco = precoSugerido(10, COM).preco!;
      const partes = composicaoDoPreco(preco, 10, COM);
      expect(partes.map((p) => p.rotulo)).toContain("Frete");
      expect(partes.reduce((s, p) => s + p.valor, 0)).toBeCloseTo(preco, 10);
      expect(partes.find((p) => p.rotulo === "Marketing")!.valor).toBeCloseTo(preco * 0.01, 10);
    });
  });
});

describe("produção e rendimento", () => {
  it("recalcula o custo por unidade pelo rendimento real", () => {
    const r = resultadoProducao({
      quantidadePrevista: 200,
      quantidadeProduzida: 190,
      custoPrevisto: 61.5,
      custoReal: 61.5,
    });
    expect(r.custoUnitarioPrevisto).toBeCloseTo(0.3075, 10);
    expect(r.custoUnitarioReal).toBeCloseTo(0.32368, 5);
    expect(r.variacaoRendimentoPct).toBeCloseTo(-5, 10);
    expect(r.perdaPct).toBeCloseTo(5, 10);
    expect(r.variacaoCustoUnitarioPct).toBeCloseTo(5.263, 3);
    expect(r.variacaoConsumoPct).toBe(0);
  });

  it("rendimento acima do previsto não é perda", () => {
    const r = resultadoProducao({
      quantidadePrevista: 100,
      quantidadeProduzida: 104,
      custoPrevisto: 10,
      custoReal: 10,
    });
    expect(r.perdaPct).toBe(0);
    expect(r.variacaoRendimentoPct).toBeCloseTo(4, 10);
  });

  it("nada produzido: sem custo por unidade", () => {
    const r = resultadoProducao({
      quantidadePrevista: 100,
      quantidadeProduzida: 0,
      custoPrevisto: 10,
      custoReal: 10,
    });
    expect(r.custoUnitarioReal).toBeNull();
    expect(r.perdaPct).toBe(100);
  });

  it("custo real médio corrige o previsto atual pelo consumo e rendimento somados", () => {
    const producoes = [
      { quantidadePrevista: 200, quantidadeProduzida: 190, custoPrevisto: 61.5, custoReal: 61.5 },
      { quantidadePrevista: 200, quantidadeProduzida: 200, custoPrevisto: 61.5, custoReal: 67.65 },
    ];
    // consumo: 129,15 / 123 = 1,05 · rendimento: 400 / 390
    expect(custoUnitarioRealMedio(0.3075, producoes)).toBeCloseTo(0.3075 * 1.05 * (400 / 390), 10);
    expect(custoUnitarioRealMedio(0.3075, [])).toBeNull();
  });
});

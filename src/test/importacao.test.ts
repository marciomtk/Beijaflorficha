import { describe, expect, it } from "vitest";
import { lerLinhaGrupo, lerRelatorio, type Celula } from "@/lib/importacao";

// Reproduz o layout do relatório "Produtos - Dados Fiscais" exportado em .xls pelo ERP:
// colunas espalhadas por células mescladas, linhas de grupo, subtotais e total geral.
const n = null;
function linha(celulas: Record<number, Celula>, largura = 22): Celula[] {
  return Array.from({ length: largura }, (_, i) => celulas[i] ?? n);
}
const CAB = linha({
  1: "Código",
  3: "Descrição",
  13: "Unidade",
  15: "Cod.Barras",
  17: "Custo",
  19: "Venda",
  21: "NCM",
});
const prod = (codigo: Celula, descricao: string, un: string, custo: Celula, venda: Celula) =>
  linha({ 1: codigo, 3: descricao, 13: un, 15: "789", 17: custo, 19: venda, 21: "19052090" });

const RELATORIO: Celula[][] = [
  linha({ 7: "Produtos - Dados Fiscais" }),
  [],
  linha({ 0: "Emissão: 12/12/2026-10:29", 18: "Página" }),
  CAB,
  [],
  linha({ 0: "Grupo: PADARIA - Subgrupo: PAES  " }),
  prod(10, "PAO DE SAL", "un", 0.31, 0.5),
  [],
  prod(11, "PAO DOCE", "UN", "0,45", "1,20"),
  linha({ 17: 0.76, 19: 1.7 }), // subtotal do grupo
  linha({ 0: "Total de registros", 5: 2 }),
  linha({ 0: "Grupo: INSUMOS" }),
  prod("12", "FARINHA DE TRIGO 5KG", "KG", 4.2, 0),
  linha({ 0: "Total de registros", 5: 1 }),
  linha({ 0: "Total geral de registros", 5: 3 }),
  linha({ 0: "Beija-Flor (12/12/2026-10:29)" }),
];

describe("leitura do relatório de custos", () => {
  it("lê produtos, grupos, emissão e confere o total geral", () => {
    const r = lerRelatorio(RELATORIO);
    expect(r.erros).toEqual([]);
    expect(r.emitidoEm).toBe("12/12/2026-10:29");
    expect(r.totalInformado).toBe(3);
    expect(r.grupos).toBe(2);
    expect(r.produtos).toEqual([
      {
        codigo: 10,
        descricao: "PAO DE SAL",
        unidade: "UN",
        codigoBarras: "789",
        grupo: "PADARIA",
        subgrupo: "PAES",
        custo: 0.31,
        venda: 0.5,
      },
      {
        codigo: 11,
        descricao: "PAO DOCE",
        unidade: "UN",
        codigoBarras: "789",
        grupo: "PADARIA",
        subgrupo: "PAES",
        custo: 0.45,
        venda: 1.2,
      },
      {
        codigo: 12,
        descricao: "FARINHA DE TRIGO 5KG",
        unidade: "KG",
        codigoBarras: "789",
        grupo: "INSUMOS",
        subgrupo: null,
        custo: 4.2,
        venda: 0,
      },
    ]);
  });

  it("acusa quando o total geral não confere", () => {
    const r = lerRelatorio(RELATORIO.filter((l) => l[3] !== "PAO DOCE"));
    expect(r.erros.join(" ")).toMatch(/informa 3 produtos.*lidos 2/);
  });

  it("acusa código repetido", () => {
    const r = lerRelatorio([...RELATORIO.slice(0, -2), prod(10, "PAO DE SAL", "UN", 0.3, 0.5)]);
    expect(r.erros.join(" ")).toMatch(/Código 10 aparece duas vezes/);
  });

  it("recusa planilha que não é o relatório", () => {
    const r = lerRelatorio([
      ["Nome", "Telefone"],
      ["Fulano", "123"],
    ]);
    expect(r.produtos).toEqual([]);
    expect(r.erros[0]).toMatch(/Não encontrei as colunas/);
  });

  it("ignora cabeçalho repetido por quebra de página", () => {
    const r = lerRelatorio([...RELATORIO.slice(0, 9), CAB, ...RELATORIO.slice(9)]);
    expect(r.erros).toEqual([]);
    expect(r.produtos).toHaveLength(3);
  });

  it("separa grupo e subgrupo", () => {
    expect(lerLinhaGrupo("Grupo: CABO - Subgrupo: ACELERADOR  ")).toEqual({
      grupo: "CABO",
      subgrupo: "ACELERADOR",
    });
    expect(lerLinhaGrupo("Grupo: USO E CONSUMO")).toEqual({
      grupo: "USO E CONSUMO",
      subgrupo: null,
    });
    expect(lerLinhaGrupo("Total de registros")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { data, lerNumero, moedaUnitaria, paraCampo, pct } from "@/lib/formato";

describe("formatação pt-BR", () => {
  it("lê números digitados", () => {
    expect(lerNumero("1.234,56")).toBe(1234.56);
    expect(lerNumero("0,5")).toBe(0.5);
    expect(lerNumero("1234.56")).toBe(1234.56);
    expect(lerNumero("1.500")).toBe(1500);
    expect(lerNumero("R$ 10,00")).toBe(10);
    expect(lerNumero("")).toBeNull();
    expect(lerNumero("abc")).toBeNull();
    expect(lerNumero(",")).toBeNull();
  });

  it("escreve números para edição sem separador de milhar", () => {
    expect(paraCampo(1234.5)).toBe("1234,5");
    expect(paraCampo(null)).toBe("");
  });

  it("custo unitário pequeno ganha 4 casas", () => {
    expect(moedaUnitaria(0.3075).replace(/\s/g, " ")).toBe("R$ 0,3075");
    expect(moedaUnitaria(12.5).replace(/\s/g, " ")).toBe("R$ 12,50");
    expect(moedaUnitaria(null)).toBe("—");
  });

  it("percentual com sinal", () => {
    expect(pct(5.263, 1, true)).toBe("+5,3%");
    expect(pct(-5, 1, true)).toBe("-5,0%");
  });

  it("data de campo @db.Date sem deslocar fuso", () => {
    expect(data("2026-12-12T00:00:00.000Z")).toBe("12/12/2026");
  });
});

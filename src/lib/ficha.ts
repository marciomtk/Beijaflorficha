// Junta os cálculos de calculo.ts para uma ficha vinda da API (lista e editor usam o mesmo).

import {
  analisarPreco,
  custoDaReceita,
  custoPorUnidade,
  percentuaisEfetivos,
  precoSugerido,
  resultadoProducao,
  type ItemCusto,
  type Percentuais,
  type PercentuaisFicha,
} from "./calculo";
import type { ResumoProducao } from "./dados";

export type DadosFicha = PercentuaisFicha & {
  rendimento: number;
  itens: ItemCusto[];
  precoErp: number | null;
};

export function resumoFicha(f: DadosFicha, padrao: Percentuais, custoUnitarioBase?: number | null) {
  const custoTotal = custoDaReceita(f.itens);
  const custoUnitario = custoPorUnidade(custoTotal, f.rendimento);
  const pcts = percentuaisEfetivos(f, padrao);
  const base = custoUnitarioBase ?? custoUnitario;
  const sugerido = base === null ? null : precoSugerido(base, pcts);
  const noPrecoErp =
    base !== null && f.precoErp !== null ? analisarPreco(f.precoErp, base, pcts) : null;
  return { custoTotal, custoUnitario, pcts, sugerido, noPrecoErp };
}

export const resultadoDe = (p: ResumoProducao) => resultadoProducao(p);

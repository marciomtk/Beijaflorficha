// Formatação pt-BR e leitura de números digitados ("1.234,56", "0,5").

const cacheMoeda = new Map<number, Intl.NumberFormat>();
const cacheNumero = new Map<string, Intl.NumberFormat>();

/** R$ com `casas` decimais — custos unitários pequenos usam 4 (R$ 0,3075). */
export function moeda(v: number | null | undefined, casas = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  let f = cacheMoeda.get(casas);
  if (!f) {
    f = new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: casas,
      maximumFractionDigits: casas,
    });
    cacheMoeda.set(casas, f);
  }
  return f.format(v);
}

/** Custo unitário: 4 casas abaixo de R$ 1, 2 casas a partir daí. */
export const moedaUnitaria = (v: number | null | undefined) =>
  moeda(v, v !== null && v !== undefined && Math.abs(v) < 1 && v !== 0 ? 4 : 2);

export function numero(v: number | null | undefined, min = 0, max = 4): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const chave = `${min}|${max}`;
  let f = cacheNumero.get(chave);
  if (!f) {
    f = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: min, maximumFractionDigits: max });
    cacheNumero.set(chave, f);
  }
  return f.format(v);
}

export function pct(v: number | null | undefined, casas = 1, sinal = false): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const s = numero(v, casas, casas);
  return `${sinal && v > 0 ? "+" : ""}${s}%`;
}

/**
 * Lê um número digitado em pt-BR. Aceita "1.234,56", "1234,56", "0,5" e também "1234.56"
 * (ponto como decimal quando não há vírgula e o ponto não separa milhar). Vazio → null.
 */
export function lerNumero(texto: string): number | null {
  const t = texto.trim().replace(/\s/g, "").replace(/^R\$/i, "");
  if (!t) return null;
  let normal: string;
  if (t.includes(",")) normal = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) normal = t.replace(/\./g, "");
  else normal = t;
  if (!/^-?\d*\.?\d*$/.test(normal) || normal === "" || normal === "-" || normal === ".")
    return null;
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}

/** Casas decimais das quantidades (insumos, rendimento, lotes, produção): 1,000. */
export const CASAS_QUANTIDADE = 3;

/** Arredonda para `casas` decimais (evita 0,1 + 0,2 = 0,30000000000000004). */
export function arredondar(v: number, casas: number): number {
  const f = 10 ** casas;
  return Math.round((v + Number.EPSILON) * f) / f;
}

/**
 * Texto para um campo editável (sem separador de milhar, vírgula decimal). `min` fixa as
 * casas mostradas: paraCampo(1, 3, 3) → "1,000".
 */
export function paraCampo(v: number | null | undefined, max = 4, min = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "";
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: Math.min(min, max),
    maximumFractionDigits: max,
    useGrouping: false,
  }).format(v);
}

/** Data (AAAA-MM-DD ou ISO de um campo @db.Date) → dd/mm/aaaa, sem deslocar fuso. */
export function data(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : "—";
}

export function dataHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

/** Hoje no fuso do navegador, como AAAA-MM-DD. */
export function hojeIso(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

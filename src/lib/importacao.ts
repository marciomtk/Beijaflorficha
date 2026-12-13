// Leitura do relatório "Produtos - Dados Fiscais" exportado pelo Beija-Flor ERP em Excel (.xls).
//
// O relatório é uma página impressa convertida em planilha: as colunas ficam em posições
// espalhadas (células mescladas), com linhas de grupo ("Grupo: CABO - Subgrupo: ACELERADOR"),
// subtotais por grupo, "Total de registros" e, no fim, "Total geral de registros". As colunas são
// achadas pelo nome do cabeçalho, não pela posição; o total geral confere a leitura.

import type { ImportacaoEnvio } from "./dados";

export type Celula = string | number | boolean | Date | null | undefined;

export type ProdutoLido = ImportacaoEnvio["produtos"][number];

export type LeituraRelatorio = {
  produtos: ProdutoLido[];
  emitidoEm: string | null;
  totalInformado: number | null;
  grupos: number;
  custoZero: number;
  /** Problemas que impedem a importação. */
  erros: string[];
};

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

// Nomes aceitos para cada coluna (sem acento, minúsculos).
const COLUNAS = {
  codigo: ["codigo", "cod", "cod."],
  descricao: ["descricao"],
  unidade: ["unidade", "un", "und"],
  codigoBarras: ["cod.barras", "cod. barras", "codigo de barras", "ean"],
  custo: ["custo", "preco de custo", "custo unitario"],
  venda: ["venda", "preco de venda", "preco"],
} as const;
type Coluna = keyof typeof COLUNAS;
const OBRIGATORIAS = ["codigo", "descricao", "unidade", "custo", "venda"] as const;
type Posicoes = Record<(typeof OBRIGATORIAS)[number], number> & Partial<Record<Coluna, number>>;

function acharCabecalho(linhas: Celula[][]): { indice: number; pos: Posicoes } | null {
  for (let i = 0; i < Math.min(linhas.length, 60); i++) {
    const linha = linhas[i] ?? [];
    const pos: Partial<Record<Coluna, number>> = {};
    linha.forEach((c, j) => {
      if (typeof c !== "string") return;
      const nome = semAcento(c);
      for (const [col, nomes] of Object.entries(COLUNAS) as [Coluna, readonly string[]][]) {
        if (pos[col] === undefined && nomes.includes(nome)) pos[col] = j;
      }
    });
    if (OBRIGATORIAS.every((c) => pos[c] !== undefined)) return { indice: i, pos: pos as Posicoes };
  }
  return null;
}

/** Número de uma célula: já numérica, ou texto pt-BR ("1.234,56"). */
function lerValor(c: Celula): number | null {
  if (typeof c === "number") return Number.isFinite(c) ? c : null;
  if (typeof c !== "string") return null;
  const t = c.trim().replace(/^R\$\s*/i, "");
  if (!t) return null;
  const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}

function lerCodigo(c: Celula): number | null {
  if (typeof c === "number") return Number.isInteger(c) && c > 0 ? c : null;
  if (typeof c === "string" && /^\s*\d+\s*$/.test(c)) {
    const n = Number(c);
    return n > 0 && n <= 2147483647 ? n : null;
  }
  return null;
}

const texto = (c: Celula) =>
  c === null || c === undefined ? "" : (typeof c === "string" ? c : String(c)).trim();

const primeiroTexto = (linha: Celula[]) => {
  for (const c of linha) if (typeof c === "string" && c.trim()) return c.trim();
  return "";
};

/** "Grupo: X - Subgrupo: Y" → { grupo: "X", subgrupo: "Y" }. */
export function lerLinhaGrupo(t: string): { grupo: string; subgrupo: string | null } | null {
  const m = /^Grupo:\s*(.*?)(?:\s*-\s*Subgrupo:\s*(.*))?$/i.exec(t.trim());
  if (!m) return null;
  return { grupo: (m[1] ?? "").trim(), subgrupo: m[2]?.trim() || null };
}

export function lerRelatorio(linhas: Celula[][]): LeituraRelatorio {
  const cab = acharCabecalho(linhas);
  if (!cab) {
    return {
      produtos: [],
      emitidoEm: null,
      totalInformado: null,
      grupos: 0,
      custoZero: 0,
      erros: [
        'Não encontrei as colunas Código, Descrição, Unidade, Custo e Venda. Use o relatório "Produtos - Dados Fiscais" do ERP exportado em Excel.',
      ],
    };
  }
  const { pos } = cab;

  let emitidoEm: string | null = null;
  let totalInformado: number | null = null;
  let grupo: { grupo: string; subgrupo: string | null } | null = null;
  const grupos = new Set<string>();
  const produtos: ProdutoLido[] = [];
  const erros: string[] = [];
  const codigos = new Map<number, number>(); // código → linha

  // Emissão fica acima do cabeçalho.
  for (let i = 0; i < cab.indice; i++) {
    const t = primeiroTexto(linhas[i] ?? []);
    const m = /^Emiss[aã]o:\s*(.+)$/i.exec(t);
    if (m) emitidoEm = m[1]!.trim();
  }

  for (let i = cab.indice + 1; i < linhas.length; i++) {
    const linha = linhas[i] ?? [];
    const t = primeiroTexto(linha);

    // Cabeçalho repetido (quebra de página em relatórios maiores).
    if (typeof linha[pos.codigo] === "string" && semAcento(String(linha[pos.codigo])) === "codigo")
      continue;

    if (/^Grupo:/i.test(t) && lerCodigo(linha[pos.codigo]) === null) {
      grupo = lerLinhaGrupo(t);
      if (grupo) grupos.add(`${grupo.grupo}|${grupo.subgrupo ?? ""}`);
      continue;
    }
    if (/^Total geral de registros/i.test(t)) {
      const n = linha.find((c) => typeof c === "number");
      if (typeof n === "number") totalInformado = n;
      continue;
    }

    const codigo = lerCodigo(linha[pos.codigo]);
    if (codigo === null) continue; // subtotal, "Total de registros", rodapé, linha vazia

    const descricao = texto(linha[pos.descricao]);
    const custo = lerValor(linha[pos.custo]);
    const venda = lerValor(linha[pos.venda]);
    const linhaPlanilha = i + 1;

    if (!descricao) erros.push(`Linha ${linhaPlanilha}: produto ${codigo} sem descrição.`);
    if (custo === null || custo < 0)
      erros.push(`Linha ${linhaPlanilha}: custo inválido no produto ${codigo}.`);
    if (venda === null || venda < 0)
      erros.push(`Linha ${linhaPlanilha}: preço de venda inválido no produto ${codigo}.`);
    const repetido = codigos.get(codigo);
    if (repetido !== undefined)
      erros.push(`Código ${codigo} aparece duas vezes (linhas ${repetido} e ${linhaPlanilha}).`);
    codigos.set(codigo, linhaPlanilha);

    produtos.push({
      codigo,
      descricao,
      unidade: texto(linha[pos.unidade]).toUpperCase(),
      codigoBarras: pos.codigoBarras === undefined ? null : texto(linha[pos.codigoBarras]) || null,
      grupo: grupo?.grupo || null,
      subgrupo: grupo?.subgrupo ?? null,
      custo: custo ?? 0,
      venda: venda ?? 0,
    });
  }

  if (produtos.length === 0) erros.push("Nenhum produto encontrado no arquivo.");
  if (totalInformado !== null && totalInformado !== produtos.length) {
    erros.push(
      `O relatório informa ${totalInformado} produtos no total geral, mas foram lidos ${produtos.length}. Confira se o arquivo está completo.`,
    );
  }

  return {
    produtos,
    emitidoEm,
    totalInformado,
    grupos: grupos.size,
    custoZero: produtos.filter((p) => p.custo === 0).length,
    erros: erros.slice(0, 20),
  };
}

/** Lê o arquivo no navegador (o SheetJS só é baixado quando alguém importa). */
export async function lerArquivo(arquivo: File): Promise<LeituraRelatorio> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await arquivo.arrayBuffer(), { type: "array" });
  const nome = wb.SheetNames[0];
  const planilha = nome ? wb.Sheets[nome] : undefined;
  if (!planilha) throw new Error("A planilha está vazia.");
  const linhas = XLSX.utils.sheet_to_json<Celula[]>(planilha, {
    header: 1,
    raw: true,
    defval: null,
  });
  return lerRelatorio(linhas);
}

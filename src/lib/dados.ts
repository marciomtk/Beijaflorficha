// Tipos das respostas de /api/ficha (bjapi) e os hooks de consulta/gravação.

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiArquivo } from "./api";
import type { Percentuais, PercentuaisFicha } from "./calculo";

export type ProdutoCusto = {
  codigo: number;
  descricao: string;
  unidade: string;
  codigoBarras: string | null;
  grupo: string | null;
  subgrupo: string | null;
  custo: number;
  venda: number;
  atualizadoEm: string;
};

export type Importacao = {
  id: string;
  arquivoNome: string;
  emitidoEm: string | null;
  totalProdutos: number;
  novos: number;
  atualizados: number;
  createdAt: string;
};

export type SessaoFicha = {
  empresa: { id: string; nome: string; slug: string };
  /** A loja tem o login do site do Beija-Flor ERP na integração: dá para buscar o relatório. */
  erpDisponivel: boolean;
  ultimaImportacao: Importacao | null;
  produtosComCusto: number;
};

export type Parametros = Percentuais & {
  despesasFixasMes: number | null;
  faturamentoMes: number | null;
};

export type ItemFicha = {
  id: string;
  produtoCodigo: number | null;
  descricao: string;
  unidadeErp: string;
  quantidade: number;
  unidade: string;
  fatorConversao: number;
  custoManual: number | null;
  custoImportado: number | null;
  unidadeErpAtual: string | null;
};

export type ResumoProducao = {
  id: string;
  fichaId: string;
  produtoCodigo: number;
  nome: string;
  data: string;
  lotes: number;
  unidade: string;
  quantidadePrevista: number;
  quantidadeProduzida: number;
  custoPrevisto: number;
  custoReal: number;
  observacoes: string | null;
  createdAt: string;
};

export type Ficha = PercentuaisFicha & {
  id: string;
  produtoCodigo: number;
  nome: string;
  rendimento: number;
  unidadeRendimento: string;
  observacoes: string | null;
  ativo: boolean;
  createdAt: string;
  updatedAt: string;
  produto: ProdutoCusto | null;
  itens: ItemFicha[];
};

export type FichaLista = Ficha & { totalProducoes: number; ultimaProducao: ResumoProducao | null };
export type FichaDetalhe = Ficha & { producoes: ResumoProducao[] };

export type ItemProducao = {
  id: string;
  produtoCodigo: number | null;
  descricao: string;
  unidade: string;
  unidadeErp: string;
  fatorConversao: number;
  custoUnitario: number;
  quantidadePrevista: number;
  quantidadeReal: number;
};
export type ProducaoDetalhe = ResumoProducao & { itens: ItemProducao[] };

export type FichaEnvio = PercentuaisFicha & {
  produtoCodigo: number;
  rendimento: number;
  unidadeRendimento: string;
  observacoes: string | null;
  ativo: boolean;
  itens: {
    produtoCodigo: number | null;
    descricao: string;
    unidadeErp: string;
    quantidade: number;
    unidade: string;
    fatorConversao: number;
    custoManual: number | null;
  }[];
};

export type ProducaoEnvio = {
  fichaId: string;
  data: string;
  lotes: number;
  quantidadeProduzida: number;
  observacoes: string | null;
  itens: { fichaItemId: string; quantidadeReal: number }[];
};

export type ImportacaoEnvio = {
  arquivoNome: string;
  emitidoEm: string | null;
  totalInformado: number | null;
  produtos: Omit<ProdutoCusto, "atualizadoEm">[];
};

// ── Consultas ────────────────────────────────────────────────────────

// As mesmas consultas dos hooks, para buscar fora de um componente (ex.: a impressão).
export const consultaSessao = () =>
  queryOptions({ queryKey: ["sessao"], queryFn: () => api<SessaoFicha>("/ficha/sessao") });
export const consultaParametros = () =>
  queryOptions({ queryKey: ["parametros"], queryFn: () => api<Parametros>("/ficha/parametros") });
export const consultaFicha = (id: string) =>
  queryOptions({
    queryKey: ["ficha", id],
    queryFn: () => api<FichaDetalhe>(`/ficha/fichas/${encodeURIComponent(id)}`),
  });
export const consultaProducao = (id: string) =>
  queryOptions({
    queryKey: ["producao", id],
    queryFn: () => api<ProducaoDetalhe>(`/ficha/producoes/${encodeURIComponent(id)}`),
  });

export const useSessaoFicha = () => useQuery(consultaSessao());

export const useParametros = () => useQuery(consultaParametros());

export const useFichas = () =>
  useQuery({ queryKey: ["fichas"], queryFn: () => api<FichaLista[]>("/ficha/fichas") });

export const useFicha = (id: string | null) =>
  useQuery({ ...consultaFicha(id ?? ""), enabled: !!id });

export const useProducoes = (fichaId?: string) =>
  useQuery({
    queryKey: ["producoes", fichaId ?? "todas"],
    queryFn: () =>
      api<ResumoProducao[]>(
        `/ficha/producoes${fichaId ? `?fichaId=${encodeURIComponent(fichaId)}` : ""}`,
      ),
  });

export const useProducao = (id: string) => useQuery(consultaProducao(id));

export const useImportacoes = () =>
  useQuery({
    queryKey: ["importacoes"],
    queryFn: () => api<Importacao[]>("/ficha/custos/importacoes"),
  });

export type PaginaCustos = {
  itens: ProdutoCusto[];
  total: number;
  pagina: number;
  porPagina: number;
};

export const buscarCustos = (busca: string, pagina = 1, porPagina = 50) =>
  api<PaginaCustos>(
    `/ficha/custos?${new URLSearchParams({ busca, pagina: String(pagina), porPagina: String(porPagina) })}`,
  );

export const useCustos = (busca: string, pagina: number, porPagina = 50) =>
  useQuery({
    queryKey: ["custos", busca, pagina, porPagina],
    queryFn: () => buscarCustos(busca, pagina, porPagina),
    placeholderData: (anterior) => anterior,
  });

// ── Gravação ─────────────────────────────────────────────────────────

export function useSalvarFicha() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dados }: { id: string | null; dados: FichaEnvio }) =>
      id
        ? api<Ficha>(`/ficha/fichas/${encodeURIComponent(id)}`, { method: "PUT", body: dados })
        : api<Ficha>("/ficha/fichas", { method: "POST", body: dados }),
    onSuccess: (f) => {
      void qc.invalidateQueries({ queryKey: ["fichas"] });
      void qc.invalidateQueries({ queryKey: ["ficha", f.id] });
    },
  });
}

export function useExcluirFicha() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`/ficha/fichas/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["fichas"] }),
  });
}

export function useRegistrarProducao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dados: ProducaoEnvio) =>
      api<ResumoProducao>("/ficha/producoes", { method: "POST", body: dados }),
    onSuccess: (p) => {
      void qc.invalidateQueries({ queryKey: ["producoes"] });
      void qc.invalidateQueries({ queryKey: ["fichas"] });
      void qc.invalidateQueries({ queryKey: ["ficha", p.fichaId] });
    },
  });
}

export function useExcluirProducao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`/ficha/producoes/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["producoes"] });
      void qc.invalidateQueries({ queryKey: ["fichas"] });
      void qc.invalidateQueries({ queryKey: ["ficha"] });
    },
  });
}

export function useSalvarParametros() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dados: Parametros) =>
      api<Parametros>("/ficha/parametros", { method: "PUT", body: dados }),
    onSuccess: (p) => qc.setQueryData(["parametros"], p),
  });
}

// A bjapi entra no site do ERP com o login da integração e devolve o relatório
// "Produtos - Dados Fiscais" em .xls, o mesmo do "Exportar para Excel". Nada é
// gravado: o arquivo passa pela mesma leitura e prévia do arquivo enviado à mão.
export const NOME_RELATORIO_ERP = "Beija-Flor ERP - Produtos Dados Fiscais.xls";

export async function baixarRelatorioErp(): Promise<File> {
  const blob = await apiArquivo("/ficha/custos/relatorio-erp");
  return new File([blob], NOME_RELATORIO_ERP, { type: "application/vnd.ms-excel" });
}

export function useImportarCustos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dados: ImportacaoEnvio) =>
      api<Importacao>("/ficha/custos/importacoes", { method: "POST", body: dados }),
    onSuccess: () => {
      for (const k of ["custos", "importacoes", "sessao", "fichas", "ficha"])
        void qc.invalidateQueries({ queryKey: [k] });
    },
  });
}

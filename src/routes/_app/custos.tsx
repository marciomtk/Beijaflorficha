import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CloudDownload,
  FileSpreadsheet,
  History,
  LoaderCircle,
  Package,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import {
  Busca,
  Carregando,
  Indicador,
  Mensagem,
  Secao,
  Selo,
  Titulo,
  Vazio,
  classeBotao,
  tabela,
} from "@/components/base";
import { LoadingButton } from "@/components/comum/LoadingButton";
import { notify } from "@/components/comum/notify";
import { mensagemDeErro } from "@/lib/api";
import {
  NOME_RELATORIO_ERP,
  baixarRelatorioErp,
  useCustos,
  useImportacoes,
  useImportarCustos,
  useSessaoFicha,
} from "@/lib/dados";
import { dataHora, moedaUnitaria, numero } from "@/lib/formato";
import { lerArquivo, type LeituraRelatorio } from "@/lib/importacao";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/custos")({
  head: () => ({ meta: [{ title: "Custos do ERP — Ficha Técnica" }] }),
  component: Custos,
});

function Custos() {
  return (
    <div className="space-y-5">
      <Titulo
        titulo="Custos do ERP"
        descricao="A API do Beija-Flor não informa o preço de custo: ele vem do relatório de produtos do ERP."
      />
      <Importar />
      <Catalogo />
      <Historico />
    </div>
  );
}

// ── Importação ───────────────────────────────────────────────────────

function PassosManuais() {
  return (
    <ol className="ml-4 list-decimal space-y-1 text-ui text-brand-muted marker:text-brand-subtle">
      <li>
        No ERP, abra{" "}
        <span className="font-medium text-brand-ink">
          Relatórios › Listas › Produtos - Dados Fiscais
        </span>{" "}
        e deixe os filtros em branco.
      </li>
      <li>
        Na seta do botão <span className="font-medium text-brand-ink">Gráfico</span>, escolha{" "}
        <span className="font-medium text-brand-ink">Exportar para Excel</span>.
      </li>
      <li>Arraste o arquivo .xls ao lado. Nada é gravado antes de você confirmar.</li>
    </ol>
  );
}

/** Cabeçalho das tabelas de produtos (prévia e catálogo): a descrição fica com a sobra. */
function CabecalhoProdutos({ markup }: { markup?: boolean }) {
  const ultima = markup ? "" : "pr-5";
  return (
    <tr className={tabela.cabeca}>
      <th className={cn(tabela.th, "w-20 pl-5")}>Código</th>
      <th className={tabela.th}>Produto</th>
      <th className={cn(tabela.th, "w-20")}>Un</th>
      <th className={cn(tabela.th, "w-28 text-right")}>Custo</th>
      <th className={cn(tabela.th, "w-28 text-right", ultima)}>Venda</th>
      {markup && <th className={cn(tabela.th, "w-24 pr-5 text-right")}>Markup</th>}
    </tr>
  );
}

/** Descrição do produto com grupo / subgrupo embaixo. */
function CelulaProduto({
  p,
}: {
  p: { descricao: string; grupo: string | null; subgrupo: string | null };
}) {
  const grupo = [p.grupo, p.subgrupo].filter(Boolean).join(" / ");
  return (
    <td className={tabela.td}>
      <div className="leading-snug font-medium">{p.descricao}</div>
      {grupo && <div className="text-meta text-brand-subtle">{grupo}</div>}
    </td>
  );
}

function Importar() {
  const importar = useImportarCustos();
  const erpDisponivel = useSessaoFicha().data?.erpDisponivel ?? false;
  const entrada = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [leitura, setLeitura] = useState<LeituraRelatorio | null>(null);
  const [lendo, setLendo] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState("");
  const [arrastando, setArrastando] = useState(false);

  const limpar = () => {
    setLeitura(null);
    setArquivo(null);
    if (entrada.current) entrada.current.value = "";
  };

  const escolher = async (f: File | undefined) => {
    setErro("");
    setLeitura(null);
    setArquivo(null);
    if (!f) return;
    if (!/\.xlsx?$/i.test(f.name)) {
      setErro(
        "Envie o relatório em Excel (.xls ou .xlsx). A leitura do PDF ainda não está disponível.",
      );
      return;
    }
    setLendo(true);
    try {
      setArquivo(f);
      setLeitura(await lerArquivo(f));
    } catch (e) {
      setErro(`Não foi possível ler o arquivo: ${mensagemDeErro(e)}`);
    } finally {
      setLendo(false);
    }
  };

  const buscarDoErp = async () => {
    setErro("");
    setLeitura(null);
    setArquivo(null);
    setBuscando(true);
    let f: File;
    try {
      f = await baixarRelatorioErp();
    } catch (e) {
      setErro(`Não foi possível buscar o relatório no ERP: ${mensagemDeErro(e)}`);
      return;
    } finally {
      setBuscando(false);
    }
    await escolher(f);
  };

  const confirmar = async () => {
    if (!arquivo || !leitura || leitura.erros.length) return;
    setErro("");
    try {
      const r = await importar.mutateAsync({
        arquivoNome: arquivo.name,
        emitidoEm: leitura.emitidoEm,
        totalInformado: leitura.totalInformado,
        produtos: leitura.produtos,
      });
      notify.success(
        `${numero(r.totalProdutos)} produtos importados`,
        `${numero(r.novos)} novos e ${numero(r.atualizados)} atualizados. As fichas já usam o custo novo.`,
      );
      limpar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  };

  const confere = leitura?.totalInformado === leitura?.produtos.length;

  return (
    <Secao
      rotulo="Atualizar custos"
      descricao="Relatório Produtos - Dados Fiscais do Beija-Flor ERP"
      icone={RefreshCw}
      destaque
    >
      <div className="grid gap-5 px-5 py-5 lg:grid-cols-[1fr_1.15fr]">
        <div className="space-y-4">
          {erpDisponivel && (
            <div className="rounded-xl border border-[#dfe6ff] bg-[linear-gradient(135deg,#f5f8ff_0%,#eef2ff_100%)] p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-badge text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_20px_-10px_rgba(70,50,230,0.9)]">
                  <CloudDownload className="size-5" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <p className="text-ui-lg font-semibold text-brand-navy">
                    Buscar direto do Beija-Flor ERP
                  </p>
                  <p className="mt-0.5 text-ui text-brand-muted">
                    O BFStore entra no site do ERP com o login da integração da loja e baixa o
                    relatório. Você confere a prévia antes de importar.
                  </p>
                </div>
              </div>
              <LoadingButton
                variant="brand"
                className="mt-3.5 w-full sm:w-auto"
                onClick={buscarDoErp}
                disabled={lendo || importar.isPending}
                loading={buscando}
                loadingText="Buscando no ERP…"
                icon={<CloudDownload />}
              >
                Buscar do ERP
              </LoadingButton>
            </div>
          )}
          <div>
            <p className="mb-1.5 text-ui font-semibold text-brand-ink">
              {erpDisponivel ? "Ou exporte à mão" : "Como exportar do Beija-Flor ERP"}
            </p>
            <PassosManuais />
          </div>
          <p className="text-meta leading-relaxed text-brand-subtle">
            Cada importação atualiza custo, preço e descrição pelo código do produto. As fichas
            passam a usar o custo novo; produções já registradas mantêm o custo do dia em que foram
            feitas.
          </p>
        </div>

        <div>
          <button
            type="button"
            onClick={() => entrada.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setArrastando(true);
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={(e) => {
              e.preventDefault();
              setArrastando(false);
              void escolher(e.dataTransfer.files[0]);
            }}
            className={cn(
              "focus-ring flex h-full min-h-44 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
              arrastando
                ? "border-brand-blue bg-[#eef2ff]"
                : "border-[#c9d3ee] bg-[#fafbfe] hover:border-brand-blue/60 hover:bg-[#f5f7ff]",
            )}
          >
            <span className="grid size-12 place-items-center rounded-xl bg-[#e9f6ee] text-[#16a34a]">
              {lendo ? (
                <LoaderCircle className="size-6 animate-spin" />
              ) : (
                <FileSpreadsheet className="size-6" strokeWidth={1.8} />
              )}
            </span>
            <span className="text-ui-lg font-semibold text-brand-ink">
              {lendo
                ? "Lendo o arquivo…"
                : arquivo
                  ? arquivo.name
                  : "Arraste o .xls aqui ou clique para escolher"}
            </span>
            <span className="text-meta text-brand-subtle">
              Excel (.xls ou .xlsx) exportado do relatório Produtos - Dados Fiscais
            </span>
          </button>
          <input
            ref={entrada}
            type="file"
            accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(e) => void escolher(e.target.files?.[0])}
          />
        </div>
      </div>

      {erro && (
        <div className="px-5 pb-4">
          <Mensagem tipo="erro">{erro}</Mensagem>
        </div>
      )}

      {leitura && arquivo && (
        <div className="border-t border-[#dfe6ff] animate-in fade-in-0 slide-in-from-top-1 duration-300">
          <div className="grid grid-cols-2 md:grid-cols-5 md:divide-x md:divide-[#eef0f7]">
            <Indicador
              rotulo="Produtos lidos"
              valor={numero(leitura.produtos.length)}
              tom="marca"
            />
            <Indicador
              rotulo="Total do relatório"
              valor={leitura.totalInformado === null ? "—" : numero(leitura.totalInformado)}
              tom={leitura.totalInformado === null ? "apagado" : confere ? "bom" : "ruim"}
              detalhe={
                leitura.totalInformado === null
                  ? "sem total geral no arquivo"
                  : confere
                    ? "✓ confere com o lido"
                    : "✕ não confere"
              }
            />
            <Indicador rotulo="Grupos / subgrupos" valor={numero(leitura.grupos)} />
            <Indicador
              rotulo="Com custo zero"
              valor={numero(leitura.custoZero)}
              tom={leitura.custoZero ? "ruim" : "normal"}
              detalhe="digite o custo na ficha, se usar"
            />
            <Indicador rotulo="Emissão" valor={leitura.emitidoEm ?? "—"} tom="apagado" />
          </div>

          {leitura.erros.length > 0 && (
            <div className="border-t border-[#eef0f7] px-5 py-3">
              <Mensagem tipo="erro">
                <ul className="ml-4 list-disc">
                  {leitura.erros.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </Mensagem>
            </div>
          )}

          {leitura.produtos.length > 0 && (
            <div className="max-h-72 overflow-auto border-t border-[#eef0f7]">
              <table className={cn(tabela.tabela, "min-w-[600px]")}>
                <thead className="sticky top-0 z-10">
                  <CabecalhoProdutos />
                </thead>
                <tbody>
                  {leitura.produtos.slice(0, 100).map((p) => (
                    <tr key={p.codigo} className={cn(tabela.linha, "h-10")}>
                      <td className={cn(tabela.td, "pl-5 text-brand-muted tabular-nums")}>
                        {p.codigo}
                      </td>
                      <CelulaProduto p={p} />
                      <td className={tabela.td}>
                        <Selo>{p.unidade}</Selo>
                      </td>
                      <td
                        className={cn(
                          tabela.td,
                          "text-right tabular-nums",
                          p.custo === 0 && "font-medium text-destructive",
                        )}
                      >
                        {moedaUnitaria(p.custo)}
                      </td>
                      <td className={cn(tabela.td, "pr-5 text-right tabular-nums")}>
                        {moedaUnitaria(p.venda)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {leitura.produtos.length > 100 && (
                <div className={tabela.rodape}>
                  Mostrando 100 de {numero(leitura.produtos.length)} produtos.
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef0f7] bg-[#fafbfe] px-5 py-3">
            <p className="text-meta text-brand-subtle">Confira a prévia: nada foi gravado ainda.</p>
            <div className="flex gap-2">
              <button onClick={limpar} className={classeBotao("contorno")}>
                <X /> Cancelar
              </button>
              <LoadingButton
                variant="brand"
                onClick={confirmar}
                disabled={leitura.erros.length > 0}
                loading={importar.isPending}
                loadingText="Importando…"
                icon={<Upload />}
              >
                Importar {numero(leitura.produtos.length)} produtos
              </LoadingButton>
            </div>
          </div>
        </div>
      )}
    </Secao>
  );
}

// ── Catálogo importado ───────────────────────────────────────────────

function Catalogo() {
  const [texto, setTexto] = useState("");
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(1);
  const custos = useCustos(busca, pagina, 50);

  useEffect(() => {
    const t = setTimeout(() => {
      setBusca(texto.trim());
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [texto]);

  const total = custos.data?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / 50));

  return (
    <Secao
      rotulo="Catálogo de custos"
      descricao={`${numero(total)} ${total === 1 ? "produto" : "produtos"}${busca ? " encontrados" : ""}`}
      icone={Package}
      direita={
        <Busca
          valor={texto}
          aoMudar={setTexto}
          placeholder="Descrição, código ou código de barras"
          className="w-full sm:w-80"
        />
      }
    >
      {custos.isLoading && <Carregando />}
      {custos.error && (
        <div className="p-5">
          <Mensagem tipo="erro">{mensagemDeErro(custos.error)}</Mensagem>
        </div>
      )}
      {custos.data && custos.data.itens.length === 0 && (
        <div className="p-5">
          {busca ? (
            <Vazio>Nada encontrado para “{busca}”</Vazio>
          ) : (
            <Vazio icone={Package} titulo="Nenhum custo importado ainda">
              Busque o relatório do ERP ou arraste o arquivo exportado no quadro acima.
            </Vazio>
          )}
        </div>
      )}
      {custos.data && custos.data.itens.length > 0 && (
        <div
          className={cn("overflow-x-auto transition-opacity", custos.isFetching && "opacity-60")}
        >
          <table className={cn(tabela.tabela, "min-w-[640px]")}>
            <thead>
              <CabecalhoProdutos markup />
            </thead>
            <tbody>
              {custos.data.itens.map((p) => (
                <tr key={p.codigo} className={cn(tabela.linha, "hover:bg-[#f8f9fd]")}>
                  <td className={cn(tabela.td, "pl-5 text-brand-muted tabular-nums")}>
                    {p.codigo}
                  </td>
                  <CelulaProduto p={p} />
                  <td className={tabela.td}>
                    <Selo>{p.unidade}</Selo>
                  </td>
                  <td
                    className={cn(
                      tabela.td,
                      "text-right tabular-nums",
                      p.custo === 0 && "font-medium text-destructive",
                    )}
                  >
                    {moedaUnitaria(p.custo)}
                  </td>
                  <td className={cn(tabela.td, "text-right tabular-nums")}>
                    {moedaUnitaria(p.venda)}
                  </td>
                  <td className={cn(tabela.td, "pr-5 text-right text-brand-muted tabular-nums")}>
                    {p.custo > 0 ? `${numero(p.venda / p.custo, 2, 2)}×` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {paginas > 1 && (
        <div className="flex items-center justify-between border-t border-[#eef0f7] px-5 py-2.5">
          <span className="text-meta text-brand-muted">
            Página {pagina} de {paginas}
          </span>
          <div className="flex gap-2">
            <button
              disabled={pagina <= 1}
              onClick={() => setPagina((p) => p - 1)}
              className={classeBotao("contorno", "h-control-sm")}
            >
              <ChevronLeft /> Anterior
            </button>
            <button
              disabled={pagina >= paginas}
              onClick={() => setPagina((p) => p + 1)}
              className={classeBotao("contorno", "h-control-sm")}
            >
              Próxima <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </Secao>
  );
}

function Historico() {
  const importacoes = useImportacoes();
  const lista = importacoes.data ?? [];
  return (
    <Secao
      rotulo="Importações"
      descricao="Histórico das atualizações de custo · as 30 mais recentes"
      icone={History}
      direita={
        lista.length > 0 && (
          <Selo tom="marca" className="text-meta">
            {lista.length} {lista.length === 1 ? "importação" : "importações"}
          </Selo>
        )
      }
    >
      {importacoes.isLoading && <Carregando />}
      {importacoes.error && (
        <div className="p-5">
          <Mensagem tipo="erro">{mensagemDeErro(importacoes.error)}</Mensagem>
        </div>
      )}
      {importacoes.data && lista.length === 0 && (
        <div className="p-5">
          <Vazio icone={History}>Nenhuma importação ainda.</Vazio>
        </div>
      )}
      {lista.length > 0 && (
        <div className="max-h-[360px] overflow-auto">
          <table className={cn(tabela.tabela, "min-w-[680px]")}>
            <thead className="sticky top-0 z-10">
              <tr className={tabela.cabeca}>
                <th className={cn(tabela.th, "w-40 pl-5")}>Data</th>
                <th className={tabela.th}>Origem</th>
                <th className={cn(tabela.th, "w-24 text-right")}>Produtos</th>
                <th className={cn(tabela.th, "w-24 text-right")}>Novos</th>
                <th className={cn(tabela.th, "w-24 text-right")}>Atualizados</th>
                <th className={cn(tabela.th, "w-44 pr-5 text-right")}>Relatório emitido em</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((i) => {
                const doErp = i.arquivoNome === NOME_RELATORIO_ERP;
                const Icone = doErp ? CloudDownload : FileSpreadsheet;
                return (
                  <tr key={i.id} className={cn(tabela.linha, "hover:bg-[#f8f9fd]")}>
                    <td className={cn(tabela.td, "pl-5 tabular-nums")}>{dataHora(i.createdAt)}</td>
                    <td className={tabela.td}>
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-md",
                            doErp ? "bg-[#eef2ff] text-brand-blue" : "bg-[#e9f6ee] text-[#16a34a]",
                          )}
                        >
                          <Icone className="size-3.5" strokeWidth={2} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium whitespace-nowrap">
                            {doErp ? "Buscado do ERP" : "Arquivo enviado"}
                          </div>
                          {!doErp && (
                            <div
                              className="truncate text-meta text-brand-subtle"
                              title={i.arquivoNome}
                            >
                              {i.arquivoNome}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className={cn(tabela.td, "text-right font-medium tabular-nums")}>
                      {numero(i.totalProdutos)}
                    </td>
                    <td
                      className={cn(
                        tabela.td,
                        "text-right tabular-nums",
                        i.novos > 0 ? "font-medium text-success" : "text-brand-muted",
                      )}
                    >
                      {i.novos > 0 ? `+${numero(i.novos)}` : "0"}
                    </td>
                    <td className={cn(tabela.td, "text-right text-brand-muted tabular-nums")}>
                      {numero(i.atualizados)}
                    </td>
                    <td className={cn(tabela.td, "pr-5 text-right text-brand-muted tabular-nums")}>
                      {i.emitidoEm ?? "—"}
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

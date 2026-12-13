import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, Search, Upload, X } from "lucide-react";
import {
  Carregando,
  Indicador,
  Mensagem,
  Secao,
  Titulo,
  Vazio,
  classeBotao,
} from "@/components/base";
import { mensagemDeErro } from "@/lib/api";
import {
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
    <div className="space-y-6">
      <Titulo
        rotulo="03 · Catálogo"
        titulo="CUSTOS DO ERP"
        descricao="A API do Beija-Flor não informa o preço de custo: ele vem do relatório exportado do ERP."
      />
      <Importar />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_380px]">
        <Catalogo />
        <Historico />
      </div>
    </div>
  );
}

// ── Importação ───────────────────────────────────────────────────────

function Importar() {
  const importar = useImportarCustos();
  const erpDisponivel = useSessaoFicha().data?.erpDisponivel ?? false;
  const entrada = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [leitura, setLeitura] = useState<LeituraRelatorio | null>(null);
  const [lendo, setLendo] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [arrastando, setArrastando] = useState(false);

  const escolher = async (f: File | undefined) => {
    setErro("");
    setOk("");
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
    setOk("");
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
      setOk(
        `${numero(r.totalProdutos)} produtos importados (${numero(r.novos)} novos, ${numero(r.atualizados)} atualizados).`,
      );
      setLeitura(null);
      setArquivo(null);
      if (entrada.current) entrada.current.value = "";
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  };

  return (
    <Secao rotulo="Importar relatório de custos" destaque>
      <div className="grid gap-6 px-5 py-5 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-2 text-sm">
          {erpDisponivel && (
            <div className="mb-4 space-y-2 border-b border-border pb-4">
              <p className="font-semibold">Buscar direto do Beija-Flor ERP</p>
              <p className="text-muted-foreground">
                O BFStore entra no site do ERP com o login da integração da loja e baixa o relatório{" "}
                <span className="text-foreground">Produtos - Dados Fiscais</span>. Você confere a
                prévia antes de importar.
              </p>
              <button
                type="button"
                onClick={buscarDoErp}
                disabled={buscando || lendo || importar.isPending}
                className={classeBotao("primario", "px-5")}
              >
                <Download size={13} /> {buscando ? "BUSCANDO NO ERP…" : "BUSCAR DO ERP"}
              </button>
            </div>
          )}
          <p className="font-semibold">
            {erpDisponivel ? "Ou exporte à mão" : "Como exportar do Beija-Flor ERP"}
          </p>
          <ol className="ml-4 list-decimal space-y-1 text-muted-foreground">
            <li>
              No ERP, abra{" "}
              <span className="text-foreground">
                Relatórios › Listas › Produtos - Dados Fiscais
              </span>{" "}
              e deixe os filtros em branco.
            </li>
            <li>
              Na seta do botão <span className="text-foreground">Gráfico</span>, escolha{" "}
              <span className="text-foreground">Exportar para Excel</span>.
            </li>
            <li>Arraste o arquivo .xls aqui. Nada é gravado antes de você confirmar.</li>
          </ol>
          <p className="font-mono text-[11px] text-muted-foreground">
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
              "flex w-full flex-col items-center justify-center gap-2 border-2 border-dashed px-6 py-7 font-mono text-xs transition",
              arrastando
                ? "border-primary bg-primary/5 text-primary"
                : "border-border text-muted-foreground hover:border-primary/60 hover:text-foreground",
            )}
          >
            <FileSpreadsheet size={22} />
            {lendo
              ? "Lendo o arquivo…"
              : arquivo
                ? arquivo.name
                : "Arraste o .xls aqui ou clique para escolher"}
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

      {(erro || ok) && (
        <div className="px-5 pb-4">
          {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
          {ok && <Mensagem tipo="ok">{ok}</Mensagem>}
        </div>
      )}

      {leitura && arquivo && (
        <div className="border-t border-border">
          <div className="grid grid-cols-2 divide-x divide-border md:grid-cols-5">
            <Indicador
              rotulo="Produtos lidos"
              valor={numero(leitura.produtos.length)}
              tom="marca"
            />
            <Indicador
              rotulo="Total do relatório"
              valor={leitura.totalInformado === null ? "—" : numero(leitura.totalInformado)}
              tom={
                leitura.totalInformado === null
                  ? "apagado"
                  : leitura.totalInformado === leitura.produtos.length
                    ? "bom"
                    : "ruim"
              }
              detalhe={
                leitura.totalInformado === null
                  ? "sem total geral no arquivo"
                  : leitura.totalInformado === leitura.produtos.length
                    ? "✓ confere com o lido"
                    : "✕ não confere"
              }
            />
            <Indicador rotulo="Grupos / subgrupos" valor={numero(leitura.grupos)} />
            <Indicador
              rotulo="Com custo zero"
              valor={numero(leitura.custoZero)}
              tom={leitura.custoZero ? "ruim" : "apagado"}
              detalhe="digite o custo na ficha, se usar"
            />
            <Indicador rotulo="Emissão" valor={leitura.emitidoEm ?? "—"} tom="apagado" />
          </div>

          {leitura.erros.length > 0 && (
            <div className="border-t border-border px-5 py-3">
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
            <div className="max-h-64 overflow-auto border-t border-border">
              <table className="w-full font-mono text-xs">
                <thead className="sticky top-0 bg-card">
                  <tr className="border-b border-border text-left">
                    {["Código", "Descrição", "Un", "Grupo", "Custo", "Venda"].map((h, i) => (
                      <th
                        key={h}
                        className={cn("label-tech px-4 py-2 font-normal", i > 3 && "text-right")}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {leitura.produtos.slice(0, 100).map((p) => (
                    <tr key={p.codigo} className="border-b border-border/60 last:border-0">
                      <td className="px-4 py-1.5 text-primary/80">{p.codigo}</td>
                      <td className="px-4 py-1.5">{p.descricao}</td>
                      <td className="px-4 py-1.5 text-muted-foreground">{p.unidade}</td>
                      <td className="px-4 py-1.5 text-muted-foreground">
                        {[p.grupo, p.subgrupo].filter(Boolean).join(" / ")}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-1.5 text-right tabular-nums",
                          p.custo === 0 && "text-destructive",
                        )}
                      >
                        {moedaUnitaria(p.custo)}
                      </td>
                      <td className="px-4 py-1.5 text-right tabular-nums">
                        {moedaUnitaria(p.venda)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {leitura.produtos.length > 100 && (
                <div className="px-4 py-2 font-mono text-[11px] text-muted-foreground">
                  Mostrando 100 de {numero(leitura.produtos.length)} produtos.
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
            <button
              onClick={() => {
                setLeitura(null);
                setArquivo(null);
                if (entrada.current) entrada.current.value = "";
              }}
              className={classeBotao("fantasma")}
            >
              <X size={13} /> CANCELAR
            </button>
            <button
              onClick={confirmar}
              disabled={leitura.erros.length > 0 || importar.isPending}
              className={classeBotao("primario", "px-5")}
            >
              <Upload size={13} />{" "}
              {importar.isPending
                ? "IMPORTANDO…"
                : `IMPORTAR ${numero(leitura.produtos.length)} PRODUTOS`}
            </button>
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
      rotulo={`Catálogo de custos · ${numero(total)} produtos`}
      direita={
        <div className="relative w-80">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            className="field-tech w-full pl-8"
            placeholder="Descrição, código ou código de barras"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </div>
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
          <Vazio>{busca ? "Nada encontrado" : "Nenhum custo importado ainda"}</Vazio>
        </div>
      )}
      {custos.data && custos.data.itens.length > 0 && (
        <div className={cn("overflow-x-auto", custos.isFetching && "opacity-60")}>
          <table className="w-full font-mono text-xs">
            <thead>
              <tr className="border-b border-border text-left">
                {["Código", "Descrição", "Un", "Grupo", "Custo", "Venda", "Markup"].map((h, i) => (
                  <th
                    key={h}
                    className={cn("label-tech px-4 py-2.5 font-normal", i > 3 && "text-right")}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {custos.data.itens.map((p) => (
                <tr
                  key={p.codigo}
                  className="border-b border-border/60 last:border-0 hover:bg-sunken"
                >
                  <td className="px-4 py-2 text-primary/80">{p.codigo}</td>
                  <td className="px-4 py-2">{p.descricao}</td>
                  <td className="px-4 py-2 text-muted-foreground">{p.unidade}</td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {[p.grupo, p.subgrupo].filter(Boolean).join(" / ")}
                  </td>
                  <td
                    className={cn(
                      "px-4 py-2 text-right tabular-nums",
                      p.custo === 0 && "text-destructive",
                    )}
                  >
                    {moedaUnitaria(p.custo)}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{moedaUnitaria(p.venda)}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                    {p.custo > 0 ? `${numero(p.venda / p.custo, 2, 2)}×` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {paginas > 1 && (
        <div className="flex items-center justify-between border-t border-border px-4 py-2 font-mono text-[11px] text-muted-foreground">
          <span>
            Página {pagina} de {paginas}
          </span>
          <div className="flex gap-3">
            <button
              disabled={pagina <= 1}
              onClick={() => setPagina((p) => p - 1)}
              className="hover:text-primary disabled:opacity-40"
            >
              ← anterior
            </button>
            <button
              disabled={pagina >= paginas}
              onClick={() => setPagina((p) => p + 1)}
              className="hover:text-primary disabled:opacity-40"
            >
              próxima →
            </button>
          </div>
        </div>
      )}
    </Secao>
  );
}

function Historico() {
  const importacoes = useImportacoes();
  return (
    <Secao rotulo="Importações">
      {importacoes.isLoading && <Carregando />}
      {importacoes.data && importacoes.data.length === 0 && (
        <div className="p-5 font-mono text-xs text-muted-foreground">Nenhuma importação ainda.</div>
      )}
      <div className="divide-y divide-border">
        {(importacoes.data ?? []).map((i) => (
          <div key={i.id} className="px-4 py-2.5 font-mono text-xs">
            <div className="flex justify-between gap-2">
              <span className="truncate">{i.arquivoNome}</span>
              <span className="shrink-0 text-muted-foreground">{dataHora(i.createdAt)}</span>
            </div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              {numero(i.totalProdutos)} produtos · {numero(i.novos)} novos · {numero(i.atualizados)}{" "}
              atualizados{i.emitidoEm ? ` · emitido ${i.emitidoEm}` : ""}
            </div>
          </div>
        ))}
      </div>
    </Secao>
  );
}

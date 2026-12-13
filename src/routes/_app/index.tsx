import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Factory, Plus, Search } from "lucide-react";
import {
  Carregando,
  Indicador,
  Mensagem,
  Secao,
  Titulo,
  Vazio,
  classeBotao,
  corTom,
  tomVariacao,
} from "@/components/base";
import { mensagemDeErro } from "@/lib/api";
import { useFichas, useParametros, useSessaoFicha } from "@/lib/dados";
import { resultadoDe, resumoFicha } from "@/lib/ficha";
import { moeda, moedaUnitaria, numero, pct } from "@/lib/formato";

export const Route = createFileRoute("/_app/")({
  head: () => ({ meta: [{ title: "Fichas técnicas — Ficha Técnica" }] }),
  component: Fichas,
});

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function Fichas() {
  const navigate = useNavigate();
  const fichas = useFichas();
  const parametros = useParametros();
  const sessao = useSessaoFicha();
  const [busca, setBusca] = useState("");
  const [inativas, setInativas] = useState(false);

  const linhas = useMemo(() => {
    if (!fichas.data || !parametros.data) return [];
    const termo = semAcento(busca.trim());
    return fichas.data
      .filter((f) => inativas || f.ativo)
      .filter(
        (f) => !termo || semAcento(f.nome).includes(termo) || String(f.produtoCodigo) === termo,
      )
      .map((f) => ({
        ficha: f,
        resumo: resumoFicha({ ...f, precoErp: f.produto?.venda ?? null }, parametros.data),
        ultima: f.ultimaProducao ? resultadoDe(f.ultimaProducao) : null,
      }));
  }, [fichas.data, parametros.data, busca, inativas]);

  const ativas = fichas.data?.filter((f) => f.ativo) ?? [];
  const abaixoDaMeta = linhas.filter(
    (l) =>
      l.ficha.ativo &&
      l.resumo.noPrecoErp &&
      l.resumo.noPrecoErp.lucroPct < l.resumo.pcts.margemPct - 0.05,
  ).length;
  const semCusto = sessao.data && sessao.data.produtosComCusto === 0;

  return (
    <div className="space-y-6">
      <Titulo
        rotulo="01 · Cadastro"
        titulo="FICHAS TÉCNICAS"
        descricao="Composição de cada produto, custo por unidade e preço sugerido."
        acoes={
          <>
            <Link to="/producoes/nova" className={classeBotao("acento")}>
              <Factory size={13} /> REGISTRAR PRODUÇÃO
            </Link>
            <button
              onClick={() => navigate({ to: "/fichas/$id", params: { id: "nova" } })}
              className={classeBotao("contorno")}
              disabled={!!semCusto}
              title={semCusto ? "Importe os custos do ERP primeiro" : undefined}
            >
              <Plus size={13} /> NOVA FICHA
            </button>
          </>
        }
      />

      {semCusto && (
        <Mensagem tipo="aviso">
          Nenhum custo importado ainda. Os insumos e o produto final vêm do relatório de custos do
          ERP —{" "}
          <Link to="/custos" className="underline">
            importe o relatório
          </Link>{" "}
          para cadastrar a primeira ficha.
        </Mensagem>
      )}

      <div className="grid grid-cols-2 border border-border bg-card md:grid-cols-4 md:divide-x md:divide-border">
        <Indicador rotulo="Fichas ativas" valor={numero(ativas.length)} tom="marca" />
        <Indicador
          rotulo="Abaixo da margem desejada"
          valor={numero(abaixoDaMeta)}
          tom={abaixoDaMeta ? "ruim" : "apagado"}
          detalhe="no preço de venda atual do ERP"
        />
        <Indicador
          rotulo="Produtos com custo"
          valor={numero(sessao.data?.produtosComCusto ?? 0)}
          detalhe={sessao.data?.ultimaImportacao?.arquivoNome ?? "nenhuma importação"}
        />
        <Indicador
          rotulo="Margem desejada padrão"
          valor={parametros.data ? pct(parametros.data.margemPct) : "—"}
          detalhe={
            <Link to="/parametros" className="hover:text-primary">
              ajustar parâmetros →
            </Link>
          }
        />
      </div>

      <Secao
        rotulo={`${linhas.length} ${linhas.length === 1 ? "ficha" : "fichas"}`}
        direita={
          <div className="flex items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <input
                type="checkbox"
                className="accent-primary"
                checked={inativas}
                onChange={(e) => setInativas(e.target.checked)}
              />
              Mostrar desativadas
            </label>
            <div className="relative w-72">
              <Search
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                className="field-tech w-full pl-8"
                placeholder="Filtrar por produto ou código"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
          </div>
        }
      >
        {(fichas.isLoading || parametros.isLoading) && <Carregando />}
        {(fichas.error || parametros.error) && (
          <div className="p-5">
            <Mensagem tipo="erro">{mensagemDeErro(fichas.error ?? parametros.error)}</Mensagem>
          </div>
        )}
        {fichas.data && parametros.data && linhas.length === 0 && (
          <div className="p-5">
            <Vazio>
              {fichas.data.length === 0
                ? "Nenhuma ficha cadastrada · clique em NOVA FICHA para começar"
                : "Nenhuma ficha com esse filtro"}
            </Vazio>
          </div>
        )}
        {linhas.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full font-mono text-xs">
              <thead>
                <tr className="border-b border-border text-left">
                  {[
                    ["Código", ""],
                    ["Produto", ""],
                    ["Rendimento", "text-right"],
                    ["Custo receita", "text-right"],
                    ["Custo / un", "text-right"],
                    ["Preço sugerido", "text-right"],
                    ["Preço ERP", "text-right"],
                    ["Lucro no preço ERP", "text-right"],
                    ["Última produção", "text-right"],
                  ].map(([h, c]) => (
                    <th key={h} className={`label-tech px-4 py-2.5 font-normal ${c}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ ficha: f, resumo: r, ultima }) => {
                  const lucro = r.noPrecoErp?.lucroPct ?? null;
                  const abaixo = lucro !== null && lucro < r.pcts.margemPct - 0.05;
                  return (
                    <tr
                      key={f.id}
                      onClick={() => navigate({ to: "/fichas/$id", params: { id: f.id } })}
                      className={`cursor-pointer border-b border-border/60 last:border-0 hover:bg-sunken ${f.ativo ? "" : "opacity-50"}`}
                    >
                      <td className="px-4 py-2.5 text-primary/80">{f.produtoCodigo}</td>
                      <td className="px-4 py-2.5">
                        {f.nome}
                        {!f.ativo && (
                          <span className="ml-2 text-muted-foreground">(desativada)</span>
                        )}
                        <span className="ml-2 text-muted-foreground">· {f.itens.length} itens</span>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {numero(f.rendimento)} {f.unidadeRendimento}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{moeda(r.custoTotal)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {moedaUnitaria(r.custoUnitario)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums text-primary">
                        {r.sugerido?.viavel ? moedaUnitaria(r.sugerido.preco) : "inviável"}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {moedaUnitaria(f.produto?.venda ?? null)}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-bold tabular-nums ${lucro === null ? "text-muted-foreground" : abaixo ? "text-destructive" : "text-accent"}`}
                      >
                        {pct(lucro)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {ultima && f.ultimaProducao ? (
                          <span className={corTom[tomVariacao(ultima.variacaoRendimentoPct, true)]}>
                            rend. {pct(ultima.variacaoRendimentoPct, 1, true)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-border px-4 py-2 font-mono text-[11px] text-muted-foreground">
          Custos da última importação · preço sugerido com os percentuais de cada ficha (ou o padrão
          da loja) · lucro calculado sobre o preço de venda atual do ERP
        </div>
      </Secao>
    </div>
  );
}

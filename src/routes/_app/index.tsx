import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BadgePercent, ClipboardList, Factory, Plus, Receipt, TrendingDown } from "lucide-react";
import {
  Busca,
  Carregando,
  Indicador,
  Indicadores,
  Mensagem,
  Secao,
  Selo,
  Titulo,
  Vazio,
  classeBotao,
  corTom,
  tabela,
  tomVariacao,
} from "@/components/base";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import ilustracaoSemFichas from "@/assets/ilustracoes/fichas-vazio.svg";
import { mensagemDeErro } from "@/lib/api";
import { BotaoImprimir } from "@/components/relatorios/BotaoImprimir";
import { useFichas, useParametros, useSessaoFicha } from "@/lib/dados";
import { resultadoDe, resumoFicha } from "@/lib/ficha";
import { moeda, moedaUnitaria, numero, pct } from "@/lib/formato";
import { useImpressao } from "@/lib/relatorios";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/")({
  head: () => ({ meta: [{ title: "Fichas técnicas — Ficha Técnica" }] }),
  component: Fichas,
});

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const COLUNAS = [
  ["Código", ""],
  ["Produto", ""],
  ["Rendimento", "text-right"],
  ["Custo receita", "text-right"],
  ["Custo / un", "text-right"],
  ["Preço sugerido", "text-right"],
  ["Preço ERP", "text-right"],
  ["Lucro no preço ERP", "text-right"],
  ["Última produção", "text-right"],
] as const;

function Fichas() {
  const navigate = useNavigate();
  const fichas = useFichas();
  const parametros = useParametros();
  const sessao = useSessaoFicha();
  const [busca, setBusca] = useState("");
  const [inativas, setInativas] = useState(false);
  const { imprimirFicha, imprimindo } = useImpressao();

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
  const abrir = (id: string) => void navigate({ to: "/fichas/$id", params: { id } });

  return (
    <div className="space-y-5">
      <Titulo
        titulo="Fichas técnicas"
        descricao="Composição de cada produto, custo por unidade e preço sugerido."
        acoes={
          <>
            <Link to="/producoes/nova" className={classeBotao("contorno")}>
              <Factory /> Registrar produção
            </Link>
            <button
              onClick={() => abrir("nova")}
              className={classeBotao("primario")}
              disabled={!!semCusto}
              title={semCusto ? "Importe os custos do ERP primeiro" : undefined}
            >
              <Plus /> Nova ficha
            </button>
          </>
        }
      />

      {semCusto && (
        <Mensagem tipo="aviso">
          Nenhum custo importado ainda. Os insumos e o produto final vêm do relatório de custos do
          ERP —{" "}
          <Link to="/custos" className="font-semibold underline underline-offset-2">
            importe o relatório
          </Link>{" "}
          para cadastrar a primeira ficha.
        </Mensagem>
      )}

      <Indicadores>
        <Indicador
          rotulo="Fichas ativas"
          valor={numero(ativas.length)}
          tom="marca"
          icone={ClipboardList}
        />
        <Indicador
          rotulo="Abaixo da margem desejada"
          valor={numero(abaixoDaMeta)}
          tom={abaixoDaMeta ? "ruim" : "normal"}
          detalhe="no preço de venda atual do ERP"
          icone={TrendingDown}
        />
        <Indicador
          rotulo="Produtos com custo"
          valor={numero(sessao.data?.produtosComCusto ?? 0)}
          detalhe={
            <span className="block max-w-56 truncate">
              {sessao.data?.ultimaImportacao?.arquivoNome ?? "nenhuma importação"}
            </span>
          }
          icone={Receipt}
        />
        <Indicador
          rotulo="Margem desejada padrão"
          valor={parametros.data ? pct(parametros.data.margemPct) : "—"}
          detalhe={
            <Link to="/parametros" className="font-medium text-brand-blue hover:underline">
              Ajustar parâmetros →
            </Link>
          }
          icone={BadgePercent}
        />
      </Indicadores>

      <Secao
        rotulo="Fichas cadastradas"
        descricao={`${numero(linhas.length)} ${linhas.length === 1 ? "ficha" : "fichas"}${inativas ? " (com as desativadas)" : ""}`}
        direita={
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Checkbox
                id="mostrar-inativas"
                checked={inativas}
                onCheckedChange={(v) => setInativas(v === true)}
              />
              <Label
                htmlFor="mostrar-inativas"
                className="cursor-pointer text-ui font-normal text-brand-ink"
              >
                Mostrar desativadas
              </Label>
            </div>
            <Busca
              valor={busca}
              aoMudar={setBusca}
              placeholder="Filtrar por produto ou código"
              className="w-72"
            />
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
            {fichas.data.length === 0 ? (
              <Vazio
                ilustracao={ilustracaoSemFichas}
                titulo="Nenhuma ficha cadastrada"
                acoes={
                  !semCusto && (
                    <button onClick={() => abrir("nova")} className={classeBotao("primario")}>
                      <Plus /> Nova ficha
                    </button>
                  )
                }
              >
                Cadastre a composição de um produto para ver o custo por unidade e o preço sugerido.
              </Vazio>
            ) : (
              <Vazio>Nenhuma ficha com esse filtro</Vazio>
            )}
          </div>
        )}
        {linhas.length > 0 && (
          <div className="overflow-x-auto">
            <table className={tabela.tabela}>
              <thead>
                <tr className={tabela.cabeca}>
                  {COLUNAS.map(([h, c]) => (
                    <th key={h} className={cn(tabela.th, c)}>
                      {h}
                    </th>
                  ))}
                  <th className={cn(tabela.th, "w-12 px-2")}>
                    <span className="sr-only">Imprimir</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ ficha: f, resumo: r, ultima }) => {
                  const lucro = r.noPrecoErp?.lucroPct ?? null;
                  const abaixo = lucro !== null && lucro < r.pcts.margemPct - 0.05;
                  return (
                    <tr
                      key={f.id}
                      tabIndex={0}
                      onClick={() => abrir(f.id)}
                      onKeyDown={(e) => e.key === "Enter" && abrir(f.id)}
                      className={cn(tabela.linhaClicavel, !f.ativo && "opacity-60")}
                    >
                      <td className={cn(tabela.td, "text-brand-muted tabular-nums")}>
                        {f.produtoCodigo}
                      </td>
                      <td className={tabela.td}>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{f.nome}</span>
                          {!f.ativo && <Selo>Desativada</Selo>}
                        </div>
                        <div className="text-meta text-brand-subtle">
                          {f.itens.length} {f.itens.length === 1 ? "item" : "itens"}
                        </div>
                      </td>
                      <td className={cn(tabela.td, "text-right whitespace-nowrap tabular-nums")}>
                        {numero(f.rendimento)} {f.unidadeRendimento}
                      </td>
                      <td className={cn(tabela.td, "text-right tabular-nums")}>
                        {moeda(r.custoTotal)}
                      </td>
                      <td className={cn(tabela.td, "text-right tabular-nums")}>
                        {moedaUnitaria(r.custoUnitario)}
                      </td>
                      <td
                        className={cn(
                          tabela.td,
                          "text-right font-semibold tabular-nums",
                          r.sugerido?.viavel ? "text-brand-blue" : "text-destructive",
                        )}
                      >
                        {r.sugerido?.viavel ? moedaUnitaria(r.sugerido.preco) : "inviável"}
                      </td>
                      <td className={cn(tabela.td, "text-right tabular-nums")}>
                        {moedaUnitaria(f.produto?.venda ?? null)}
                      </td>
                      <td className={cn(tabela.td, "text-right")}>
                        {lucro === null ? (
                          <span className="text-brand-muted">—</span>
                        ) : (
                          <Selo tom={abaixo ? "ruim" : "bom"} className="text-meta tabular-nums">
                            {pct(lucro)}
                          </Selo>
                        )}
                      </td>
                      <td className={cn(tabela.td, "text-right whitespace-nowrap tabular-nums")}>
                        {ultima && f.ultimaProducao ? (
                          <span className={corTom[tomVariacao(ultima.variacaoRendimentoPct, true)]}>
                            rend. {pct(ultima.variacaoRendimentoPct, 1, true)}
                          </span>
                        ) : (
                          <span className="text-brand-muted">—</span>
                        )}
                      </td>
                      <td className={cn(tabela.td, "w-12 px-2 py-0 text-right")}>
                        <BotaoImprimir
                          compacto
                          rotulo={`Imprimir ficha de ${f.nome}`}
                          dica="Imprimir relatório da ficha"
                          carregando={imprimindo === `ficha:${f.id}`}
                          desabilitado={!!imprimindo && imprimindo !== `ficha:${f.id}`}
                          onImprimir={() => void imprimirFicha(f.id)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className={tabela.rodape}>
          Custos da última importação · preço sugerido com os percentuais de cada ficha (ou o padrão
          da loja) · lucro calculado sobre o preço de venda atual do ERP
        </div>
      </Secao>
    </div>
  );
}

import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ClipboardList,
  RotateCcw,
  Scale,
  Wheat,
} from "lucide-react";
import {
  Campo,
  Carregando,
  Indicador,
  Mensagem,
  NumeroInput,
  Secao,
  Titulo,
  Vazio,
  classeBotao,
  classeEntrada,
  corTom,
  tabela,
  tomVariacao,
} from "@/components/base";
import { LoadingButton } from "@/components/comum/LoadingButton";
import { notify } from "@/components/comum/notify";
import { mensagemDeErro } from "@/lib/api";
import { custoUnitarioErp, resultadoProducao } from "@/lib/calculo";
import { useFichas, useRegistrarProducao, type FichaLista } from "@/lib/dados";
import { CASAS_QUANTIDADE, hojeIso, moeda, moedaUnitaria, numero, pct } from "@/lib/formato";
import { cn } from "@/lib/utils";

type Busca = { fichaId?: string };

export const Route = createFileRoute("/_app/producoes/nova")({
  head: () => ({ meta: [{ title: "Registrar produção — Ficha Técnica" }] }),
  validateSearch: (s: Record<string, unknown>): Busca =>
    typeof s["fichaId"] === "string" ? { fichaId: s["fichaId"] } : {},
  component: NovaProducao,
});

function NovaProducao() {
  const { fichaId } = Route.useSearch();
  const navigate = useNavigate();
  const fichas = useFichas();
  const ativas = (fichas.data ?? []).filter((f) => f.ativo && f.itens.length > 0);
  const ficha = ativas.find((f) => f.id === fichaId);

  return (
    <div className="space-y-5">
      <Titulo
        antes={
          <Link
            to="/producoes"
            className="focus-ring mb-1 inline-flex items-center gap-1.5 rounded-sm text-meta font-medium text-brand-muted transition-colors hover:text-brand-blue"
          >
            <ArrowLeft className="size-3.5" /> Produções
          </Link>
        }
        titulo="Registrar produção"
        descricao="As quantidades começam pelas previstas na ficha: ajuste o que foi consumido de verdade e quanto rendeu."
      />

      {fichas.isLoading && <Carregando />}
      {fichas.error && <Mensagem tipo="erro">{mensagemDeErro(fichas.error)}</Mensagem>}

      {fichas.data && (
        <Secao
          rotulo="Ficha técnica"
          descricao="O que foi produzido"
          icone={ClipboardList}
          destaque
        >
          <div className="px-5 py-4">
            {ativas.length === 0 ? (
              <Vazio
                icone={ClipboardList}
                titulo="Nenhuma ficha pronta para produzir"
                acoes={
                  <Link
                    to="/fichas/$id"
                    params={{ id: "nova" }}
                    className={classeBotao("primario")}
                  >
                    Cadastrar ficha
                  </Link>
                }
              >
                É preciso ter uma ficha ativa com pelo menos um insumo.
              </Vazio>
            ) : (
              <Campo rotulo="Produto produzido">
                <select
                  className={cn(classeEntrada, "max-w-xl")}
                  value={ficha?.id ?? ""}
                  onChange={(e) =>
                    navigate({
                      to: "/producoes/nova",
                      search: e.target.value ? { fichaId: e.target.value } : {},
                      replace: true,
                    })
                  }
                >
                  <option value="">Escolha a ficha…</option>
                  {ativas.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.produtoCodigo} · {f.nome} (rende {numero(f.rendimento)}{" "}
                      {f.unidadeRendimento})
                    </option>
                  ))}
                </select>
              </Campo>
            )}
          </div>
        </Secao>
      )}

      {ficha && <Formulario key={ficha.id} ficha={ficha} />}
    </div>
  );
}

const COLUNAS = [
  "Insumo",
  "Previsto",
  "Real",
  "Diferença",
  "Custo previsto",
  "Custo real",
] as const;

function Formulario({ ficha }: { ficha: FichaLista }) {
  const navigate = useNavigate();
  const registrar = useRegistrarProducao();
  const [data, setData] = useState(hojeIso());
  const [lotes, setLotes] = useState<number | null>(1);
  const [produzida, setProduzida] = useState<number | null>(null);
  // Consumo real digitado por insumo; ausente = igual ao previsto.
  const [reais, setReais] = useState<Record<string, number | null>>({});
  const [observacoes, setObservacoes] = useState("");
  const [erro, setErro] = useState("");

  const n = lotes && lotes > 0 ? lotes : 0;
  const prevista = ficha.rendimento * n;

  const itens = useMemo(
    () =>
      ficha.itens.map((i) => {
        const custoUnit = custoUnitarioErp(i);
        const qtdPrevista = i.quantidade * n;
        const digitado = reais[i.id];
        const qtdReal = digitado === undefined ? qtdPrevista : (digitado ?? 0);
        const fator = i.fatorConversao > 0 ? i.fatorConversao : 1;
        return {
          ...i,
          custoUnit,
          qtdPrevista,
          qtdReal,
          editado: digitado !== undefined,
          custoPrevisto: (qtdPrevista / fator) * custoUnit,
          custoReal: (qtdReal / fator) * custoUnit,
        };
      }),
    [ficha.itens, n, reais],
  );

  const custoPrevisto = itens.reduce((s, i) => s + i.custoPrevisto, 0);
  const custoReal = itens.reduce((s, i) => s + i.custoReal, 0);
  const qtdProduzida = produzida ?? prevista;
  const res = resultadoProducao({
    quantidadePrevista: prevista,
    quantidadeProduzida: qtdProduzida,
    custoPrevisto,
    custoReal,
  });
  const un = ficha.unidadeRendimento;

  const salvar = async () => {
    setErro("");
    if (!(n > 0)) return setErro("Informe quantos lotes foram produzidos.");
    if (!data) return setErro("Informe a data da produção.");
    try {
      const p = await registrar.mutateAsync({
        fichaId: ficha.id,
        data,
        lotes: n,
        quantidadeProduzida: qtdProduzida,
        observacoes: observacoes.trim() || null,
        itens: itens.map((i) => ({ fichaItemId: i.id, quantidadeReal: i.qtdReal })),
      });
      notify.success("Produção registrada", `${ficha.nome} · ${numero(qtdProduzida)} ${un}`);
      await navigate({ to: "/producoes/$id", params: { id: p.id } });
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  };

  return (
    <>
      <Secao rotulo="Produção" descricao="Quando, quanto e o que aconteceu" icone={CalendarDays}>
        <div className="grid gap-4 px-5 py-4 sm:grid-cols-[170px_130px_210px_1fr]">
          <Campo rotulo="Data">
            <input
              type="date"
              className={classeEntrada}
              value={data}
              max={hojeIso()}
              onChange={(e) => setData(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Lotes" dica={`a ficha rende ${numero(ficha.rendimento)} ${un} por lote`}>
            <NumeroInput
              valor={lotes}
              onChange={setLotes}
              casas={CASAS_QUANTIDADE}
              fixo
              ariaLabel="Lotes"
            />
          </Campo>
          <Campo
            rotulo={`Quantidade produzida (${un})`}
            dica={`previsto: ${numero(prevista, CASAS_QUANTIDADE, CASAS_QUANTIDADE)} ${un}`}
          >
            <NumeroInput
              valor={produzida}
              onChange={setProduzida}
              casas={CASAS_QUANTIDADE}
              fixo
              placeholder={numero(prevista, CASAS_QUANTIDADE, CASAS_QUANTIDADE)}
              ariaLabel="Quantidade produzida"
            />
          </Campo>
          <Campo rotulo="Observações">
            <input
              className={classeEntrada}
              maxLength={5000}
              value={observacoes}
              placeholder="Ex.: forno desregulado, farinha de outro fornecedor…"
              onChange={(e) => setObservacoes(e.target.value)}
            />
          </Campo>
        </div>
      </Secao>

      <Secao
        rotulo="Consumo de insumos"
        descricao="Previsto × real"
        icone={Wheat}
        direita={
          Object.keys(reais).length > 0 && (
            <button
              onClick={() => setReais({})}
              className={classeBotao("fantasma", "h-control-sm")}
            >
              <RotateCcw /> Voltar tudo ao previsto
            </button>
          )
        }
      >
        <div className="overflow-x-auto">
          <table className={tabela.tabela}>
            <thead>
              <tr className={tabela.cabeca}>
                {COLUNAS.map((h, i) => (
                  <th key={h} className={cn(tabela.th, i > 0 && "text-right")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {itens.map((i) => {
                const dif =
                  i.qtdPrevista > 0 ? ((i.qtdReal - i.qtdPrevista) / i.qtdPrevista) * 100 : null;
                return (
                  <tr
                    key={i.id}
                    className={cn(tabela.linha, i.editado ? "bg-[#f8f9ff]" : "hover:bg-[#fafbfe]")}
                  >
                    <td className={tabela.td}>
                      <span className="font-medium">{i.descricao}</span>
                      {i.produtoCodigo !== null && (
                        <div className="text-meta text-brand-subtle tabular-nums">
                          Código {i.produtoCodigo}
                        </div>
                      )}
                    </td>
                    <td className={cn(tabela.td, "text-right text-brand-muted tabular-nums")}>
                      {numero(i.qtdPrevista, CASAS_QUANTIDADE, CASAS_QUANTIDADE)} {i.unidade}
                    </td>
                    <td className="w-44 px-4 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <NumeroInput
                          className="flex-1"
                          compacto
                          valor={i.editado ? (reais[i.id] ?? null) : i.qtdPrevista}
                          onChange={(v) => setReais((r) => ({ ...r, [i.id]: v }))}
                          casas={CASAS_QUANTIDADE}
                          fixo
                          ariaLabel={`Consumo real de ${i.descricao}`}
                        />
                        <span className="w-8 text-meta text-brand-muted">{i.unidade}</span>
                      </div>
                    </td>
                    <td
                      className={cn(
                        tabela.td,
                        "text-right font-medium tabular-nums",
                        corTom[tomVariacao(dif, false)],
                      )}
                    >
                      {pct(dif, 1, true)}
                    </td>
                    <td className={cn(tabela.td, "text-right text-brand-muted tabular-nums")}>
                      {moeda(i.custoPrevisto, i.custoPrevisto < 0.1 && i.custoPrevisto > 0 ? 4 : 2)}
                    </td>
                    <td className={cn(tabela.td, "text-right font-semibold tabular-nums")}>
                      {moeda(i.custoReal, i.custoReal < 0.1 && i.custoReal > 0 ? 4 : 2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="h-row border-t border-[#e6e9f4] bg-[#f6f7fb]">
                <td
                  colSpan={4}
                  className="px-4 text-right text-meta font-semibold text-brand-muted"
                >
                  Custo do lote
                </td>
                <td className="px-4 text-right text-brand-muted tabular-nums">
                  {moeda(custoPrevisto)}
                </td>
                <td className="px-4 text-right text-ui-lg font-semibold text-brand-navy tabular-nums">
                  {moeda(custoReal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className={tabela.rodape}>
          Custos de hoje (última importação do ERP). Ao salvar, o custo de cada insumo fica guardado
          com a produção — importações futuras não mudam este histórico.
        </div>
      </Secao>

      <Secao rotulo="Resultado" descricao="Previsto × realizado" icone={Scale} destaque>
        <div className="grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-[#eef0f7]">
          <Indicador
            rotulo={`Rendimento (${un})`}
            valor={`${numero(qtdProduzida)} / ${numero(prevista)}`}
            detalhe={`${pct(res.variacaoRendimentoPct, 1, true)} sobre o previsto`}
            tom={tomVariacao(res.variacaoRendimentoPct, true)}
          />
          <Indicador
            rotulo="Perda de rendimento"
            valor={pct(res.perdaPct)}
            tom={res.perdaPct ? "ruim" : "normal"}
          />
          <Indicador
            rotulo={`Custo por ${un}`}
            valor={moedaUnitaria(res.custoUnitarioReal)}
            detalhe={`previsto ${moedaUnitaria(res.custoUnitarioPrevisto)}`}
            tom={tomVariacao(res.variacaoCustoUnitarioPct, false)}
            grande
          />
          <Indicador
            rotulo="Variação do custo por unidade"
            valor={pct(res.variacaoCustoUnitarioPct, 1, true)}
            detalhe={`consumo ${pct(res.variacaoConsumoPct, 1, true)}`}
            tom={tomVariacao(res.variacaoCustoUnitarioPct, false)}
          />
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-[#eef0f7] bg-[#fafbfe] px-5 py-3">
          <div className="min-w-0 flex-1">{erro && <Mensagem tipo="erro">{erro}</Mensagem>}</div>
          <LoadingButton
            variant="brand"
            size="lg"
            onClick={salvar}
            loading={registrar.isPending}
            loadingText="Salvando…"
            icon={<Check />}
          >
            Salvar produção
          </LoadingButton>
        </div>
      </Secao>
    </>
  );
}
